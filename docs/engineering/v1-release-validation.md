# v1 release validation

> Issue #19 · measured 2026-12-22 00:07 to 00:11 UTC on `https://fangmingluan.com`, `main` at fd34806.
> Security, privacy, and accessibility results: [v1-release-audit.md](v1-release-audit.md).

## Measured

From the owner's machine in the UK (Cloudflare colo LHR), through its local proxy, which also exits in the UK. Lighthouse 13.9 simulates network and CPU throttling; observed LCP is the unthrottled load.

| Route | Form factor | Runs | Performance | LCP, simulated | LCP, observed |
|---|---|---|---|---|---|
| `/` | Desktop | 3 | 98 to 100 | 0.50 to 0.87 s | 0.64 to 1.56 s |
| `/` | Mobile | 3 | 100 | 1.02 to 1.07 s | 0.58 to 0.86 s |
| `/blog` | Desktop | 3 | 100 | 0.46 to 0.52 s | 0.78 to 0.87 s |
| `/blog` | Mobile | 3 | 100 | 1.01 to 1.05 s | 0.58 to 0.77 s |
| Post with image | Desktop | 1 | 100 | 0.67 s | 0.79 s |
| Post with image | Mobile | 1 | 100 | 1.58 s | 0.81 s |

The post ran once per form factor because each load adds a real view.

| Check | Result |
|---|---|
| UK LCP under 1.5 s (PRD 6.2) | Met in 12 of 14 runs on both figures. The exceptions: the first `/` desktop load, 1.56 s observed, and the mobile post, 1.58 s simulated |
| First-load JavaScript under 200 KB | Pass: `/` 149.9, `/blog` 181.3, post 162.0 KB gzipped |
| Blocked or third-party resources | None: every request goes to `fangmingluan.com` |
| Failed resources | `/favicon.ico` returns 404 on every page (V1) |
| Worker outcomes, `wrangler tail` | 147 invocations, all `ok`, no 5xx, none exceeded CPU. Two `/blog` requests logged "Network connection lost" with no response, consistent with the test browser dropping a prefetch |
| Worker CPU, median / maximum | `/` 13 / 67 ms, `/blog` 20 / 81 ms, post 30 / 105 ms, tag archive 24 / 137 ms, `/privacy` 10 / 60 ms. Above the 10 ms Free limit, accepted as TD-002 |
| Provider domains in public HTML | None on `/`, `/blog`, a post, a tag archive, `/moments`, `/privacy`, `/login` |
| Redirects | `www` and `http` answer 301 to `https://fangmingluan.com`, path and query kept |
| Uploaded image, UK | 200, `image/webp`, edge cache `HIT`: 265 KB at 1600 px, 659 KB at 2400 px |
| Mail DNS | SPF, DKIM, and DMARC (`p=quarantine`) records resolve |
| Rollback and restore | Worker rollback rehearsed on production, D1 restore on `blog-preview`; see [production-recovery.md](../runbooks/production-recovery.md). A restore on `blog-production` is not rehearsed |

The tail covers this test window only. The seven-day figures are below.

### Workers Logs, seven days

Read from the Cloudflare dashboard on 2026-12-22 at 02:47 UTC, production `personal-site`. Counts are log events; nearly all are one per request.

| Check | Result |
|---|---|
| Outcomes | 4,128 events with an outcome, all `ok`. None exceeded CPU, so ADR-0042 is not triggered |
| 5xx responses | None |
| Errors | 2, both "Network connection lost" at 00:08 UTC on 2026-12-22, from the measurement run above |
| Status codes | 404: 3,444. 200: 549. 308: 121. 400: 9. 303: 2. 201: 1 |
| 404 sources | The most frequent paths are scanner probes (`/wp-admin`, `/.env`, `*.php`). `/robots.txt` (53), `/favicon.ico` (28), and `/sitemap.xml` (10, planned for v1.5) are the site's own gaps |
| Worker CPU | Median 8.95 ms, p99 101 ms, maximum 289 ms, over all requests including 404s |

### Firefox and WebKit

Firefox 148 on Windows, headless, clean profile, 2026-12-22. `/`, `/blog`, `/blog/kyoto`, and `/privacy` at 1280 px, and all but the post at 390 px: no console errors, broken images, or horizontal overflow. The only failed request is the favicon (V1).

Playwright WebKit 27.2 on Windows, headless, 2026-12-22, as Desktop Safari and iPhone 15: `/`, `/blog`, `/privacy`, `/login`, and the post opened by a click from `/blog`. No console errors, failed requests, broken images, or horizontal overflow. This build shares Safari's engine but is not Safari: fonts, media codecs, and iOS browser behaviour can differ.

## Findings

| ID | Finding | Disposition |
|---|---|---|
| V1 | No favicon, so every page logs a 404 | Accepted for v1. Needs an icon from the owner, tracked in #130 |
| V2 | Production had no category, and publishing requires one (FR-BLOG-18) | Resolved 2026-12-22: the owner created one |
| V3 | The default `workers.dev` route serves the production site next to the custom domain. No page links to it | Accepted for v1. Owner decides whether to disable the route, tracked in #131 |
| V4 | The production homepage shows "Placeholder" under Profile, Experience, Selected Projects, and Skills | Accepted by the owner 2026-12-22 under the PRD placeholder rule. Content follows in #130 |

## Owner checks

Results as of 2026-12-22.

- [x] Create at least one category at `/admin/settings`. Confirmed in the production database.
- [x] Sign in with an emailed code. On the current build, 2026-12-22: code requested 02:58:14 UTC, signed in 02:58:27, so delivery took under 13 s. The owner reports that earlier codes also arrived within 30 seconds, in the inbox.
- [x] Publish a post with an image on a desktop browser in under five minutes. `/blog/kyoto`: 3 min 28 s from draft creation to publication, by database timestamps.
- [x] Open `/`, `/blog`, the new post, and `/privacy` in Firefox, Safari, and iOS Safari. Firefox passes, above. The owner reports that Chrome on a phone passes, operating system not stated. Playwright WebKit stands in for Safari at the owner's request, above; Safari on a real Apple device is not tested.
- [x] Read the wording of `/privacy`. Read by the owner on 2026-12-22, no changes requested.
- [x] Cloudflare dashboard, Workers Logs: no exceeded-CPU outcome and no 5xx in seven days, above.
- [x] Confirm a `retention.purged` log entry. First scheduled run, 2026-12-22 03:17:08 UTC: outcome `ok`, 1 ms CPU, two expired sessions deleted, none left. It had no expired sign-in code or stale rate-limit row to delete; the unit tests cover both.
- [x] Mainland load of the production domain. The owner reports no problems. Network, device, and timing not recorded (ADR-0020, TD-003).
