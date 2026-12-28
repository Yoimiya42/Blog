import type { UploadConfig } from "@/lib/upload-image";

/**
 * The image upload contract, passed in by the admin page so the editor bundle
 * never imports the media module (ADR-0024). Lives outside `editor/` so the
 * form can name it without crossing the editor runtime boundary.
 */
export interface ImageUploadConfig extends UploadConfig {
  /**
   * Lists the owner's stored images, newest first. A Server Action from the
   * media module; absent hides the library picker.
   */
  loadLibrary?: () => Promise<LibraryImage[]>;
}

/** One stored image offered by the editor's library picker. */
export interface LibraryImage {
  id: string;
  /** Article-width URL the inserted node displays. */
  url: string;
  thumbnailUrl: string;
  alt: string;
  width: number;
  height: number;
}
