import { requestSource } from "./request";

/**
 * Far above the largest cover seen, about 1 MB. The limit bounds the CPU time
 * of a save, which has 10 ms on Workers Free (TD-005).
 */
export const MAX_COVER_BYTES = 5 * 1024 * 1024;

/** Null as soon as the body passes `limit`, whatever its header claimed. */
async function readUpTo(
  body: ReadableStream<Uint8Array>,
  limit: number,
): Promise<Uint8Array | null> {
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
}

/**
 * Downloads one cover in the Worker. `url` must come from `lookUpWork`, never
 * from the browser. The caller checks that the bytes are an image. Throws on
 * any failure.
 */
export async function downloadCover(
  url: string,
  fetcher: typeof fetch = fetch,
): Promise<Uint8Array> {
  const response = await requestSource(url, {}, fetcher);
  if (!response.ok || !response.body) {
    throw new Error(`cover answered with status ${response.status}`);
  }

  const declared = Number(response.headers.get("Content-Length") ?? 0);
  const bytes =
    declared > MAX_COVER_BYTES
      ? null
      : await readUpTo(response.body, MAX_COVER_BYTES);
  if (!bytes) throw new Error("cover is too large");

  return bytes;
}
