# 0046. Life list metadata sources

- **Status**: Accepted
- **Date**: 2026-12-28
- **Requirements**: FR-LIFE-08, FR-LIFE-12, FR-LIFE-16, FR-ADMIN-12

## Context

The owner searches a title and the site fills in the cover and the facts. Covers are stored locally, never hotlinked. A source must answer a deployed Worker, and its terms must allow the use. Issue #175 tested both.

## Decision

| Category | Source | Fallback |
|---|---|---|
| Films, series, books | NeoDB | Manual entry |
| Anime, games | Bangumi | NeoDB, then manual entry |
| Songs | Apple search and lookup API | Manual entry |
| Classical works | Wikidata for the work, Apple for the recording | Manual entry |
| Playlists | Songs added by search, or by pasting several Apple Music song links | — |

- The browser on the admin page searches. NeoDB, Bangumi, Apple, and Wikidata allow cross-origin requests.
- On save, the Worker requests the chosen work again by id and downloads its cover. It never trusts a cover address sent by the browser.
- The Worker fetches only from `neodb.social`, `api.bgm.tv`, `lain.bgm.tv`, `itunes.apple.com`, `is1-ssl.mzstatic.com` (the only artwork host seen), and `www.wikidata.org`. It refuses a redirect to any other host.
- Worker requests carry a `User-Agent` that names the public repository, as Bangumi asks.
- An opened entry links to its source page. An Apple cover appears only beside a link to that song or album on Apple Music, with Apple's badge. The site neither plays nor stores Apple previews.
- One request imports at most 15 covers. Workers Free allows 50 subrequests per invocation, and each redirect counts.
- **The Worker does not read Apple Music playlist pages.** It works, but Apple's site terms forbid automated reading of pages.

The current content security policy sets only `frame-ancestors`, so browser search needs no change. A later `connect-src` must list the four search hosts.

## Evidence

Worker Preview of commits `ad0aaad` and `4cbb3ca` (branch deleted, never merged), 2026-12-28, one Cloudflare location (LHR). Each row is 20 requests in a row unless stated.

| Request | Passed | Note |
|---|---|---|
| NeoDB film cover, book cover | 20, 20 | Up to 1 MB |
| NeoDB, 20 different covers | 20 | All served from the source's edge cache |
| Bangumi cover | 20 | — |
| Bangumi, 20 different covers | 20 | 19 of 20 from the source's edge cache |
| Apple playlist page | 20 | 50 songs found each time |
| Apple search, artwork | 20, 20 | Documented limit is about 20 calls a minute |
| Bangumi search | 20 | — |
| NeoDB search | 19 | One 429 from its guest limit; 8 of 8 at one every 2 seconds |
| Wikidata search | 12 | 429 and "too busy" answers; needs a retry with a delay |
| Steam search, cover | 20, 20 | No cross-origin access, so a browser cannot search it |
| Open Library search | 18, then 20 | Two 521 answers in the first run |
| Open Library cover | 16, then 24 of 24 | The first run hit the subrequest limit: each cover takes two redirects to `archive.org` |
| TMDB image | 20 | The API was not tested; it needs a key |

From `https://fangmingluan.com/login` in a browser, NeoDB, Bangumi, and Apple searches each passed 20 of 20. Wikidata and Open Library passed once. Bangumi and NeoDB covers cannot be read by the browser, so the Worker downloads them.

NeoDB found all seven sample titles as its first result: three games, three films or series, and one book. Bangumi found the two games and the anime it was asked for, but missed one of two films and series and one of two books, so it does not back up NeoDB there. One Apple lookup returned all 50 songs of a playlist by id.

Not tested: other Cloudflare locations, a cover absent from the source's edge cache, and a personal playlist.

## Terms

Read 2026-12-28. No source grants rights in a cover; those stay with the publisher or studio.

| Source | Storing | Credit |
|---|---|---|
| [NeoDB](https://neodb.social/pages/terms/) | Non-commercial API use is free; no storage limit for catalogue data | Tell users the API is used and link to the source page. A share feature must include an open network such as Mastodon or Bluesky |
| [Bangumi](https://bangumi.tv/about/copyright) | CC BY-SA for entry data, covers under fair use; a maintainer [allows storing and caching public entry data](https://github.com/bangumi/api/issues/294) | Name the source |
| [Apple search API](https://performance-partners.apple.com/search-api) | Artwork only to promote the store content; previews may be streamed, never stored | Badge and link beside the artwork |
| [Apple website](https://www.apple.com/legal/internet-services/terms/site.html) | Automated page reading is forbidden | — |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) | CC0 | None required |
| [TMDB](https://www.themoviedb.org/api-terms-of-use) | Cache for at most 6 months | Logo and notice |
| [Open Library](https://openlibrary.org/dev/docs/api/covers) | Asks sites not to crawl covers and to link to its own image address | Link appreciated |

## Trade-offs

- **Gain**: No keys and no accounts. NeoDB backs up Bangumi.
- **Accept**: NeoDB is a volunteer service without an uptime promise. A long playlist takes more work to enter.
- **Reversal**: Low — each source is one adapter, and stored entries keep their covers.

## Rejected alternatives

- TMDB: the 6-month limit conflicts with permanent local covers.
- Open Library: redirects to changing `archive.org` hosts, and prefers hotlinking.
- Steam store: blocks browser search, and is not needed while NeoDB backs up Bangumi. Play time is a separate decision in M4.
- IGDB: needs a Twitch account and key; not tested.
- MusicKit for playlists: needs a paid Apple developer account.
