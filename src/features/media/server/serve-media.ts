import {
  MEDIA_CACHE_CONTROL,
  mediaCacheTag,
  mediaSourceUrl,
  mediaTransformOptions,
  parseMediaRequest,
} from "../delivery";

interface MediaSourceEnv {
  MEDIA?: Pick<R2Bucket, "head">;
  MEDIA_SOURCE_ORIGIN?: string;
  MEDIA_SOURCE_CLIENT_ID?: string;
  MEDIA_SOURCE_CLIENT_SECRET?: string;
}

/**
 * Errors must never enter Workers Cache: a cached 404 would outlive a retry,
 * and a cached 502 would pin a transient failure.
 */
function uncached(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function serveMedia(request: Request, fileName: string) {
  const media = parseMediaRequest(fileName, new URL(request.url).searchParams);

  if (!media) {
    return uncached("Bad request", 400);
  }

  // Loaded lazily: the module exists only in the Workers runtime.
  const { env } = (await import("cloudflare:workers")) as {
    env: MediaSourceEnv;
  };
  const origin = env.MEDIA_SOURCE_ORIGIN;
  const clientId = env.MEDIA_SOURCE_CLIENT_ID;
  const clientSecret = env.MEDIA_SOURCE_CLIENT_SECRET;

  if (!origin || !clientId || !clientSecret) {
    console.error(JSON.stringify({ message: "media source not configured" }));
    return uncached("Service unavailable", 503);
  }

  // Cloudflare Images keeps transformed results in its own cache, which a
  // Workers Cache purge does not reach. Checking the original first makes a
  // deleted item 404 on the first miss after deletion (ADR-0039). Misses are
  // rare: hits never run the Worker.
  if (env.MEDIA && (await env.MEDIA.head(media.key)) === null) {
    return uncached("Not found", 404);
  }

  // The Access service token reaches only the source domain. The transformed
  // result carries no metadata and may be cached publicly (ADR-0022).
  const upstream = await fetch(mediaSourceUrl(origin, media.key), {
    headers: {
      "cf-access-client-id": clientId,
      "cf-access-client-secret": clientSecret,
    },
    cf: { image: mediaTransformOptions(media.width) },
  } as RequestInit);

  if (!upstream.ok) {
    console.error(
      JSON.stringify({
        message: "media transform failed",
        key: media.key,
        width: media.width,
        status: upstream.status,
        cfResized: upstream.headers.get("cf-resized"),
      }),
    );
    // Never fall back to the original: it may be tens of megabytes.
    return upstream.status === 404
      ? uncached("Not found", 404)
      : uncached("Bad gateway", 502);
  }

  const response = new Response(
    request.method === "HEAD" ? null : upstream.body,
    upstream,
  );
  response.headers.set("Cache-Control", MEDIA_CACHE_CONTROL);
  // Cloudflare strips Cache-Tag before the response reaches the client.
  response.headers.set("Cache-Tag", mediaCacheTag(media.key));
  response.headers.delete("Set-Cookie");
  // Bypasses vinext, so next.config headers do not apply; the type is fixed.
  response.headers.set("X-Content-Type-Options", "nosniff");
  // Images belong to the personal site, which stays unindexed (FR-SITE-03).
  response.headers.set("X-Robots-Tag", "noindex");

  return response;
}
