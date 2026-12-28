import { ACCEPTED_IMAGE_TYPES } from "@/lib/upload-image";

export type { ImageUploadConfig } from "./image-upload";
export { ACCEPTED_IMAGE_TYPES, uploadImage } from "@/lib/upload-image";

/** The first accepted image file in a paste or drop, if any. */
export function firstImageFile(files: FileList | undefined | null) {
  for (const file of Array.from(files ?? [])) {
    if (ACCEPTED_IMAGE_TYPES.includes(file.type)) return file;
  }
  return null;
}
