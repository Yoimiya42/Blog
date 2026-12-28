# 0048. Life list tables

- **Status**: Accepted
- **Date**: 2026-12-28
- **Requirements**: FR-LIFE-01 to FR-LIFE-08, FR-LIFE-12 to FR-LIFE-16, FR-LIFE-19, FR-ADMIN-12, FR-ADMIN-34, FR-ADMIN-35
- **Extends**: ADR-0002, ADR-0025

## Context

ADR-0002 puts every category in one typed table with display-only fields in `meta`. It predates repeat viewings, partial dates, music, collections, and fetched covers. SQLite changes a `CHECK` only by rebuilding the table, so open lists of values must not sit in one.

## Decision

Column details: `data-model.md`.

| Table | Holds |
|---|---|
| `item` | One work, with the owner's status, score, and recommendation line |
| `item_experience` | One viewing, reading, or playthrough: start, finish, city |
| `item_facet` | Values to filter by: tags, countries, genres |
| `collection`, `collection_item` | An ordered set of works, each with a note |

**Where a field goes**

- A field that a page filters, sorts, or counts by is a column, or a facet when a work has several values.
- Everything else is in `meta`, checked by a zod schema per type: runtime, pages, hours, performers, catalogue numbers, public score. No query reads inside `meta`.
- `type`, `status`, `pace`, `source`, and `facet` are checked by the application, not by a `CHECK`. A new category needs no table rebuild.
- `type` is finer than the category in the address. The registry maps `FILM`, `SERIES`, `DOCUMENTARY`, and `ANIME` to `movies`, and `SONG` and `CLASSICAL` to `music`.
- Life list tags are facets and do not share the blog's `tag` table, whose tags have public archives in English.

**Identity**

- `id` is 12 random characters from `[a-z0-9]`. It is the address in ADR-0047 and is never reused.
- `source` and `external_id` are unique among live entries, so adding a work twice opens the first entry. A deleted work can be added again. An entry typed by hand has no external id.
- A second fetch fills empty fields only. It never changes a value that exists.

**Status**

- Four values: `WISHLIST`, `DOING`, `DONE`, `DROPPED`. A dropped work counted as done would distort the yearly count and the average.
- The owner sets the status. It is never derived from dates, because a work can be done without a known date.
- `pace` marks a long-running game: `MAIN` or `CASUAL`, null for everything else. Its joined and left dates are one experience, and coming back is a second one. Leaving sets the status to `DONE`, shown with its own label, and keeps the score.

**Dates**

- `started_on` and `finished_on` are text: `2025`, `2025-10`, or `2025-10-03`. They sort as text; newest first, a less precise date comes after the precise ones of its period.
- The database checks the shape and the order of the two. The application checks that the month and day exist.
- Repeats add rows and never change earlier ones. The latest finish is computed, not stored on `item`.

**Covers**

- `media` gains `kind`: `UPLOAD`, the default for existing rows, or `COVER`. The library shows uploads first and covers behind a filter. The post and Moments image pickers never offer covers.
- Each entry owns its cover. Replacing the cover or deleting the entry deletes the old one through ADR-0033. A failure leaves an unused cover, which the owner can delete in the library.
- The reference scan of ADR-0025 also reads `item.cover_id`. Deleting a used cover needs the second confirmation, and the entry then shows the placeholder.

**Collections**

- A playlist is a collection of songs. A work appears once in a collection. Saving rewrites the whole order in one batch.
- A deleted entry is left out when the collection is read.

**Migrations**

M2 creates `item`, `item_experience`, `item_facet`, and `media.kind`. M3 adds the collection tables. Film stills add a join table to `media` when FR-LIFE-17 starts. Every step only adds.

## Evidence

The draft SQL ran on an in-memory D1 on 2026-12-28 with 2,000 entries and 3,000 experiences.

- Refused: a duplicate work, a score of 0 or 11, invalid JSON, a malformed date, a finish before the start, one song twice in a collection.
- Accepted: every mix of partial dates, a new type, a deleted work added again. A month of 13 also passed, so the application must check it.
- Rows read: 1 for one entry, about 2,400 for a category sorted by finish date, about 9,000 for the latest finished on the home, and about 10,000 for the count per year.

Workers Free allows 5 million rows read a day, or about 500 uncached views of the heaviest page at that size. If that limit comes near, a stored `last_finished_on` column is added; no table changes shape.

## Trade-offs

- **Gain**: One entry form and one list serve every category. Filters, repeats, and collections need no JSON query.
- **Accept**: The database does not check the value lists. Renaming a tag updates many rows. Sorting by finish date reads the whole category.
- **Reversal**: Medium — additions are cheap, but entries typed by the owner must move with any change of shape.

## Rejected alternatives

- One table per facet: the same shape three times, and a migration for each new one.
- Dates as timestamps with a precision column: two columns to keep in step for no better sorting.
- Repeats as JSON on `item`: the count per year would need a JSON query.
- Covers in their own table: a second upload, delivery, and deletion path.
- `MOVIE` as one type for all of `/life/movies`: films, series, and anime could not be filtered apart.
