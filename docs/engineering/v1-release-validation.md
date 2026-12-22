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

The tail covers this test window only. It is not a long-term error rate.

## Findings

| ID | Finding | Disposition |
|---|---|---|
| V1 | No favicon, so every page logs a 404 | Open: needs an icon from the owner |
| V2 | Production has no category, and publishing requires one (FR-BLOG-18) | Open: owner creates one before the publishing test |

## Owner checks

Tick each item and note the result here or on #19.

- [ ] Create at least one category at `/admin/settings`.
- [ ] Sign in with an emailed code. Note the delivery time and whether it reached the inbox. The last production sign-in was 2026-11-22.
- [ ] Publish a post with an image on a desktop browser in under five minutes, timed from `/admin`.
- [ ] Open `/`, `/blog`, the new post, and `/privacy` in Firefox, Safari, and iOS Safari.
- [ ] Read the wording of `/privacy`.
- [ ] Cloudflare dashboard, Workers Logs for `personal-site`: note errors and exceeded-CPU outcomes over the retained days.
- [ ] After 03:17 UTC on 2026-12-22 or later, confirm a `retention.purged` log entry.
- [ ] Mainland tester loads `/`, `/blog`, and a post with an image on the production domain. Recorded, not required to pass (ADR-0020, TD-003).
