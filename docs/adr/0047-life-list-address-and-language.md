# 0047. Life list address and language

- **Status**: Accepted
- **Date**: 2026-12-28
- **Requirements**: FR-LIFE-13, FR-LIFE-19, OQ-11, OQ-16
- **Supersedes**: ADR-0007, for `/life` only

## Context

The owner wants the life list in Chinese and a shareable address for each entry. ADR-0007 reserves unprefixed paths for English. Entries have no detail page (FR-LIFE-03), so an address must open a card, not a page of facts.

## Decision

**Language**

- `/life` and every path below it are in Simplified Chinese, without a prefix. No other public path is an exception. The `/zh-hans` prefix stays reserved.
- `<html lang>` declares the language of the page: `zh-Hans` below `/life`, `en` elsewhere. Two root layouts set it: `src/app/(en)/layout.tsx` and `src/app/(zh)/layout.tsx`. Both block indexing by default (FR-SITE-03).
- Text in another language, such as an original title, carries its own `lang`.
- A missing entry answers 404 in Chinese. An address that matches no route keeps the shared English page.

**Addresses**

| Address | Shows |
|---|---|
| `/life` | Life list home |
| `/life/movies` | Films, series, documentaries, and anime |
| `/life/books`, `/life/games`, `/life/music` | One category |
| `/life/<category>/<id>` | One entry, opened as a card |
| `/life/lists/<id>` | One collection or playlist |

- `<id>` is opaque and never changes. It is not made from the title, so a corrected title keeps the address. #176 sets its format.
- Each entry has one address, whichever page opens it. A wrong category or a deleted entry answers 404.
- Filters and sorting are query parameters of a category, never part of an entry's address.

**Behaviour of a card**

- Opened from a page, the card appears over it. The list keeps its scroll position and filters. Back closes the card.
- Opened directly or reloaded, the address shows the category list with the card open. Closing it leads to the category.
- The page title names the open entry in both cases.
- At most one card is open.

The routes use a parallel slot with intercepting routes.

## Evidence

A throwaway app on vinext 1.0.0-beta.9, 2026-12-28, run with `vinext start` and driven in Chrome:

- Each root layout sent its own `lang` in the HTML. Moving between them loads the whole page.
- Cards opened from the home, a category, and a collection kept the page state. Back, forward, and reload behaved as above.
- `next build` accepts the structure.

Two defaults break the rules above, so M2 must handle and test them: a card opened over a page leaves the old title, and a second card opened from a directly loaded one shows both.

Not tested on Workers. The first M2 slice repeats the test on a Worker Preview.

## Trade-offs

- **Gain**: One entry can be shared. Screen readers and browsers know the page language.
- **Accept**: Existing routes move into the `(en)` group. Each entry needs two route files. Moving between the blog and the life list reloads the page.
- **Reversal**: Low before the personal domain (ADR-0044), when no link is shared; High after.

## Rejected alternatives

- `/zh-hans/life`: a prefix for a section with no other language.
- `lang` on a wrapper inside one English root: the document and its title still claim English.
- `?entry=<id>`: gives one entry a different address on every page that opens it.
- Title in the address: Chinese titles become long encoded strings.
