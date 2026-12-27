import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { serveMedia } from "@/features/media";
import { mediaCacheTag } from "@/features/media/delivery";

const FILE = "abcdefghij0123456789.jpg";
const stub = env as unknown as Record<string, unknown>;

function request(method = "GET") {
  return new Request(`https://example.com/media/${FILE}?w=960`, { method });
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  Object.assign(stub, {
    MEDIA_SOURCE_ORIGIN: "https://src.example.com",
    MEDIA_SOURCE_CLIENT_ID: "id",
    MEDIA_SOURCE_CLIENT_SECRET: "secret",
    MEDIA: { head: vi.fn(async () => ({ key: `media/${FILE}` })) },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const key of Object.keys(stub)) delete stub[key];
});

describe("serveMedia", () => {
  it("tags a variant so deletion can purge every width", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("image", { status: 200 })),
    );

    const response = await serveMedia(request(), FILE);

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Tag")).toBe(`media:${FILE}`);
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(mediaCacheTag(`media/${FILE}`)).toBe(`media:${FILE}`);
  });

  it("answers 404 without transforming once the original is gone", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    stub.MEDIA = { head: vi.fn(async () => null) };

    const response = await serveMedia(request(), FILE);

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("never lets an error response into the cache", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 500 })),
    );

    const failed = await serveMedia(request(), FILE);
    const bad = await serveMedia(request(), "not-a-file.gif");

    expect(failed.status).toBe(502);
    expect(failed.headers.get("Cache-Control")).toBe("no-store");
    expect(bad.status).toBe(400);
    expect(bad.headers.get("Cache-Control")).toBe("no-store");
  });
});
