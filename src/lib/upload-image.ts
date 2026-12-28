/**
 * Browser client of `POST /api/media` (ADR-0024). Lives here, not in the media
 * module, so no admin form pulls that module into its bundle. The page passes
 * the contract in.
 */
export interface UploadConfig {
  /** Endpoint that accepts the raw file body. */
  path: string;
  /** Request header that carries the URI-encoded alt text. */
  altHeader: string;
  /** Mirror of the server limit, for an early message only. */
  maxBytes: number;
}

/** Adds the header that files an image as a life list cover. */
export interface CoverUploadConfig extends UploadConfig {
  kindHeader: string;
}

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type ImageUploadResult =
  | { ok: true; mediaId: string; alt: string; url: string }
  | { ok: false; message: string };

function errorMessage(body: unknown): string | null {
  if (typeof body === "object" && body !== null && "error" in body) {
    const { error } = body as { error: unknown };
    if (typeof error === "string") return error;
  }
  return null;
}

export async function uploadImage(
  config: UploadConfig,
  file: File,
  alt: string,
  headers: Record<string, string> = {},
): Promise<ImageUploadResult> {
  // The server checks the real type and size; these only save a long upload.
  if (file.size > config.maxBytes) {
    return { ok: false, message: "Max 50 MB" };
  }
  if (/\.hei[cf]$/i.test(file.name) || /hei[cf]/i.test(file.type)) {
    return {
      ok: false,
      message: "HEIC not supported. Use JPEG.",
    };
  }

  let response: Response;
  try {
    response = await fetch(config.path, {
      method: "POST",
      body: file,
      credentials: "same-origin",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        [config.altHeader]: encodeURIComponent(alt),
        ...headers,
      },
    });
  } catch {
    return { ok: false, message: "Upload failed. Check your connection." };
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    return {
      ok: false,
      message: errorMessage(body) ?? `Upload failed (${response.status})`,
    };
  }

  const reply = (body ?? {}) as { id?: unknown; url?: unknown; alt?: unknown };
  if (typeof reply.id !== "string" || typeof reply.url !== "string") {
    return { ok: false, message: "Unexpected server reply" };
  }

  return {
    ok: true,
    mediaId: reply.id,
    url: reply.url,
    alt: typeof reply.alt === "string" ? reply.alt : alt,
  };
}

export function uploadCover(
  config: CoverUploadConfig,
  file: File,
  title: string,
): Promise<ImageUploadResult> {
  return uploadImage(config, file, title, { [config.kindHeader]: "COVER" });
}
