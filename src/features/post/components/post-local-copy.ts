import {
  createLocalCopyKeeper,
  readLocalCopy,
  removeLocalCopy,
} from "@/lib/local-copy";

import { deriveArticleContent } from "../content/derive";
import { upgradeArticleDocument } from "../content/migrate";
import { CONTENT_SCHEMA_VERSION, type ArticleDocument } from "../content/types";

interface StoredPostCopy {
  title: string;
  /** Serialised document. */
  content: string;
  schemaVersion: number;
  /** Display URLs of the images: the server may no longer list them. */
  mediaUrls: Record<string, string>;
}

/** Unsent title and body of one post, ready for the editor. */
export interface PostCopy {
  version: string;
  at: number;
  title: string;
  document: ArticleDocument;
  mediaUrls: Record<string, string>;
}

function isStoredPostCopy(value: unknown): value is StoredPostCopy {
  if (typeof value !== "object" || value === null) return false;
  const copy = value as Partial<Record<keyof StoredPostCopy, unknown>>;

  return (
    typeof copy.title === "string" &&
    typeof copy.content === "string" &&
    typeof copy.schemaVersion === "number" &&
    typeof copy.mediaUrls === "object" &&
    copy.mediaUrls !== null
  );
}

const copyKey = (postId: string) => `post:${postId}`;

/** Null without a copy, or when its document cannot be read. */
export function readPostCopy(postId: string): PostCopy | null {
  const copy = readLocalCopy(copyKey(postId), isStoredPostCopy);
  if (!copy) return null;

  let content: unknown;
  try {
    content = JSON.parse(copy.data.content);
  } catch {
    return null;
  }
  const upgraded = upgradeArticleDocument(content, copy.data.schemaVersion);

  return upgraded.ok
    ? {
        version: copy.version,
        at: copy.at,
        title: copy.data.title,
        document: upgraded.document,
        mediaUrls: copy.data.mediaUrls,
      }
    : null;
}

export function removePostCopy(postId: string): void {
  removeLocalCopy(copyKey(postId));
}

export function postCopyText(title: string, document: ArticleDocument): string {
  return `${title} ${deriveArticleContent(document).plainText}`;
}

export function createPostCopyKeeper(
  postId: string,
  /** Display URLs of the images the post opened with. */
  initialMediaUrls: Readonly<Record<string, string>> = {},
) {
  const keeper = createLocalCopyKeeper<StoredPostCopy>(copyKey(postId));
  const mediaUrls: Record<string, string> = { ...initialMediaUrls };

  return {
    start: keeper.start,
    clear: keeper.clear,

    keep(version: string, content: string, title: string): void {
      keeper.keep(version, {
        title,
        content,
        schemaVersion: CONTENT_SCHEMA_VERSION,
        mediaUrls,
      });
    },

    /** Restored text shows its images without another request. */
    addMediaUrls(urls: Readonly<Record<string, string>>): void {
      Object.assign(mediaUrls, urls);
    },
  };
}
