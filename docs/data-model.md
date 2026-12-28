# Data Model

> Moved from `PRD.md` section 5 on 2026-12-27. References to PRD section 5 mean this file; section 5.1 is "Implemented tables".
> `migrations/` defines the implemented tables. Requirements: [PRD.md](PRD.md), [shipped-requirements.md](shipped-requirements.md).

## Implemented tables

Better Auth tables are not listed. Every other field in the logical model is deferred and added by a later migration.

| Table | Fields |
|---|---|
| `Post` | `id`, `slug`, `title`, `summary`, `content`, `contentSchemaVersion`, `coverId`, `pinnedAt`, `categoryId`, `language`, `translationOf`, `status`, `publishedAt`, `createdAt`, `updatedAt`, `deletedAt` |
| `Tag` | `id`, `slug`, `name` |
| `Category` | `id`, `name`, `createdAt` |
| `PostTag` | `postId`, `tagId` |
| `Media` | `id`, `kind`, `storageKey`, `mimeType`, `width`, `height`, `sizeBytes`, `alt`, `gpsLatitude`, `gpsLongitude`, `createdAt`, `updatedAt`, `deletedAt` |
| `EditorBackground` | `userId`, `mediaId`, `opacity`, `updatedAt` |
| `PostEditorBackground` | `postId`, `mediaId`, `opacity`, `updatedAt` |
| `Moment` | `id`, `body`, `createdAt`, `updatedAt`, `deletedAt` |
| `MomentMedia` | `momentId`, `mediaId`, `position` |
| `PostView` | `postId`, `count` |
| `Reaction` | `targetType`, `targetId`, `visitorId`, `kind`, `createdAt` |
| `Item` | `id`, `type`, `title`, `originalTitle`, `originalLanguage`, `creator`, `year`, `status`, `pace`, `score`, `recommendation`, `coverId`, `source`, `externalId`, `externalUrl`, `meta`, `createdAt`, `updatedAt`, `deletedAt` |
| `ItemExperience` | `id`, `itemId`, `startedOn`, `finishedOn`, `city`, `createdAt` |
| `ItemFacet` | `itemId`, `facet`, `value`, `position` |
| `Collection` | `id`, `category`, `title`, `description`, `ranked`, `createdAt`, `updatedAt`, `deletedAt` |
| `CollectionItem` | `collectionId`, `itemId`, `position`, `note` |

- `status` accepts `DRAFT` and `PUBLISHED` only. `SCHEDULED` and `ARCHIVED` are deferred with FR-ADMIN-07 scheduling.
- `publishedAt` is set on first publication and survives unpublishing. `slug` is immutable once `publishedAt` is set.
- `updatedAt` is the optimistic concurrency token. It increases strictly on every write; a write that carries a stale token is rejected.
- `Post` deletion is soft through `deletedAt`. A deleted post is hidden from every read and releases its slug.
- `Tag` is a lookup table: no timestamps and no soft delete. Deleting a tag removes it from every post.
- `coverId` references `Media` and is null for no cover (FR-BLOG-14). Unlike an image in the content, a deleted cover does not block publishing; the post renders without a cover.
- `pinnedAt` is set when the owner pins the post and null otherwise. It orders pinned posts, most recent first. At most 3 non-deleted posts carry it (FR-BLOG-17).
- `categoryId` references `Category` and is null for a post that has never been published with one (FR-BLOG-18). `Category` is a lookup table without soft delete; a category used by a non-deleted post cannot be deleted (FR-ADMIN-30).
- `language` is a content language code from FR-BLOG-22, or null for a post that has never been published with one. `translationOf` references the original `Post` and is null for an original. An original is never itself a translation, and a group holds at most one non-deleted post per language. See ADR-0038.
- Deferred `Post` fields: `visibility`, `readingMin`, `seriesId`. Reading time is derived at render. The view count lives in `PostView`, not on `Post` (ADR-0037).
- `PostView` holds one row per viewed post, created by the first view. Writes never change `Post.updatedAt`.
- `Reaction` holds one row per like: `targetType` is `POST` and `kind` is `LIKE` in v1; `visitorId` is the anonymous `visitor_id` cookie value. Like counts are derived. It has no foreign key, so moments can reuse it (FR-MOMENT-08).
- `Media.kind` is `UPLOAD`, or `COVER` for an image that belongs to one life list entry. Lists and pickers read uploads unless covers are asked for (FR-ADMIN-35).
- `Media.width` and `height` are the displayed dimensions after EXIF orientation. `alt` is empty for a decorative image. Coordinates are owner-only. Deletion is soft through `deletedAt`; a deleted image no longer resolves and blocks publishing a post that references it.
- Deferred `Media` fields: `blurhash`, `exif`. `url` is derived from `storageKey`, not stored.
- `EditorBackground` holds one row per owner (FR-ADMIN-26). `mediaId` is null for no background; `opacity` is `0`, `25`, `50`, `75`, or `100`. A deleted `Media` row stays referenced and no longer resolves.
- `Moment` has no status: saving publishes. `body` is plain text, empty only when the moment has images. `createdAt` is the displayed date. `updatedAt` is the concurrency token, as for `Post`. Deletion is soft through `deletedAt`. Deferred `Moment` fields: `place`, `mood`, `visibility`.
- `MomentMedia` orders a moment's images by `position`, `0` to `8`. Each image appears at most once per moment. A deleted `Media` row stays referenced and is left out of the feed.
- `EditorBackground` is the owner default. `PostEditorBackground` holds a post's own choice and overrides the default; deleting the row returns the post to the default. It lives outside `Post`, so it never changes `Post.updatedAt`.

### Life list

Decided by ADR-0048.

- `type` is `FILM`, `SERIES`, `DOCUMENTARY`, `ANIME`, `BOOK`, `GAME`, `SONG`, or `CLASSICAL`. `status` is `WISHLIST`, `DOING`, `DONE`, or `DROPPED`. The application checks both.
- `title` is the Chinese title when there is one. `originalLanguage` is the language tag of `originalTitle` (ADR-0047).
- `creator` is one display line: director, author, studio, artist, or composer.
- `year` is the first release or publication, not the edition owned. For a classical work it is the first year of composition; `meta` keeps the full wording.
- `score` is an integer from 1 to 10, or null. `recommendation` is the owner's own line and may be empty.
- `pace` is `MAIN` or `CASUAL` for a long-running game and null otherwise. With it, `DONE` means the owner left the game, `DROPPED` is refused, and each `ItemExperience` is one period from joining to leaving.
- `updatedAt` is the concurrency token, as for `Post`. Deletion is soft through `deletedAt`.
- `startedOn` and `finishedOn` are partial dates: `YYYY`, `YYYY-MM`, or `YYYY-MM-DD`. Either may be null.
- Each `ItemExperience` is one viewing. A row without a date is a viewing the owner cannot date, and counts. An entry holds at most 50. Newest first is `finishedOn`, else `startedOn`, as text in descending order; rows without either come last.
- A finished work was seen once per row. A work in progress or on the wishlist counts only rows with `finishedOn`; a dropped work counts none.
- `facet` starts with `TAG`, `COUNTRY`, and `GENRE`.
- `meta` holds display-only fields per type, among them the public score (OQ-15).
- `source` is `NEODB`, `BANGUMI`, or `APPLE`, `externalId` is the id of the work there, and `externalUrl` is its public page. The Worker writes all three from the source's own answer (ADR-0046); all are null for an entry typed by hand. At most one non-deleted entry holds a work.
- `coverId` names a `Media` row of kind `COVER` that no other entry uses. Changing the cover or deleting the entry deletes the old one. It may still name a deleted cover; the entry then shows its placeholder.
- `meta` holds `hours` for a game: whole hours, 1 to 99,999. It also holds facts for display, by type: `country` and `cast` for a film, a series, a documentary, or an anime; `country` and `pages` for a book; `length` for a song; `nickname`, `catalogue`, `country`, `movement`, `performers`, and `length` for a classical track. `src/features/item/facts.ts` is the list. The `title` of a classical track is the Chinese name of the work, `creator` its composer, and `originalTitle` the name of the track. A save merges into `meta`, so fields it does not know survive.
- `Collection.category` is `movies`, `books`, `games`, or `music`, checked by the application. Every work of a collection belongs to it. `ranked` decides whether numbers show; the works have an order either way.
- `CollectionItem` holds at most 100 works, each once. Saving rewrites them all. A deleted entry keeps its row and is left out when the collection is read; the next save drops it. A collection without a live work is not public.

## Planned entities (draft)

The compact notation below covers only entities not yet migrated; it is a logical model, not executable SQL. Fields are cheap to add; relations are not — review those first.

1. Comments are polymorphic (`targetType` + `targetId`), serving posts, moments, items, photos.
2. All images go through `Media`. Business tables store a Media id, so compression, CDN, and cleanup live in one place.

```text
// ---------- Existing tables, future fields ----------
// User (Better Auth, with role and lastSeenAt; migrations 0001-0005) gains
//   comments, itemRatings, whispers, and subscription relations in v2.5.
enum Visibility { PUBLIC MEMBER FRIEND PRIVATE }   // reserved; deferred Post, Moment, Item field

// ---------- Life list, v2.5 ----------
model ItemRating {
  id        String   @id @default(cuid())
  itemId    String
  item      Item     @relation(fields: [itemId], references: [id], onDelete: Cascade)
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  score     Float
  comment   String?
  createdAt DateTime @default(now())
  @@unique([itemId, userId])   // one editable rating per user per item
}

// ---------- Gallery ----------
model Photo {
  id         String   @id @default(cuid())
  mediaId    String   @unique
  media      Media    @relation(fields: [mediaId], references: [id])
  title      String?
  story      String?
  category   PhotoCat
  albumId    String?
  album      Album?   @relation(fields: [albumId], references: [id])
  shotAt     DateTime?
  place      String?
  featured   Boolean  @default(false)
  sortWeight Int      @default(0)
}

enum PhotoCat { LANDSCAPE PORTRAIT DOCUMENTARY STREET OTHER }

model Album {
  id       String  @id @default(cuid())
  slug     String  @unique
  title    String
  intro    String?
  coverId  String?
  photos   Photo[]
}

// ---------- Interaction ----------
model Comment {
  id         String        @id @default(cuid())
  targetType CommentTarget
  targetId   String                        // polymorphic: no FK, enforced in the app layer
  userId     String
  user       User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  parentId   String?                       // one level of threading
  content    String
  status     CommentStatus @default(VISIBLE)
  createdAt  DateTime      @default(now())
  @@index([targetType, targetId])
}

enum CommentTarget { POST MOMENT ITEM PHOTO }
enum CommentStatus { VISIBLE HIDDEN PENDING }

model Whisper {
  id        String   @id @default(cuid())
  userId    String?                         // anonymous allowed
  user      User?    @relation(fields: [userId], references: [id])
  content   String
  contact   String?
  isRead    Boolean  @default(false)
  createdAt DateTime @default(now())
}

model Subscription {
  id        String   @id @default(cuid())
  userId    String   @unique
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  byEmail   Boolean  @default(true)
  token     String   @unique                // one-click unsubscribe
  createdAt DateTime @default(now())
}

```
