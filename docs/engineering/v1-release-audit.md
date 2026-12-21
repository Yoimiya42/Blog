# v1 release audit

> Issue #17 · audited 2026-12-21 against `main` at 005d4ec plus #17 fixes.
> Requirements: PRD 6.1 to 6.5. Per-change checks live in the PR template; this is the one-off release confirmation.

## Security

| Area | Check | Result |
|---|---|---|
| Admin pages | Every `src/app/(admin)` page and the admin layout call `requireOwner` on the server | Pass |
| Server Actions | All 20 actions in `src/features/*/server/*.actions.ts` checked. Owner actions call `requireOwner` first; the public ones are `recordPostViewAction`, `togglePostLikeAction`, `setBlogViewAction`, `rememberBlogViewAction` | Pass |
| Route handlers | `/api/auth/*` is Better Auth; `POST /api/media` checks Origin, then the owner session, before reading the body (ADR-0024) | Pass |
| CSRF | vinext rejects a Server Action whose `Origin` host differs from `Host`; Better Auth and `/api/media` compare Origin with the request origin; the session cookie is `SameSite=Lax`. A foreign `Origin` got 403 on all three on the built Worker | Pass |
| Input validation | Services validate with zod: article JSON (`article-content-schema.md`), link protocol allowlist, slugs, tags, categories, moments, upload type and size. Client-bound ids are passed to parameterised D1 queries | Pass; see finding S3 |
| Output | No `dangerouslySetInnerHTML`; article JSON renders through the React registry | Pass |
| Rate limits | Login code send 3 per minute per IP (Better Auth email-OTP default); likes 30 per minute per hashed IP | Pass |
| Secrets | Secrets are Worker secrets; none in the repository or `dist/client` (only Better Auth's env getter names) | Pass after S2 |
| Dependencies | `npm audit` on 2026-12-21 | Fixed for runtime (S1); tooling recorded as TD-007 |
| Response headers | `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `Permissions-Policy` on every page; `nosniff` on `/media/*` | Pass after S4 |

### Findings

| ID | Finding | Disposition |
|---|---|---|
| S1 | The Worker shipped the React 19.2.8 RSC decoder, in range of GHSA-xqc2-xf4c-x3h3 (unauthenticated RCE). better-auth 1.7.3 and next 16.3.4 carried advisories for unused features | Fixed in #123: React 19.3.1, plugin-rsc 0.5.41, better-auth 1.7.31, next 16.5.3 |
| S2 | `.dev.vars` and `.env.*` other than `*.local` were not ignored | Fixed: `.gitignore` covers both |
| S3 | A forged owner request with a non-string bound id raises a D1 bind error, so the owner sees a 500 | Accepted: owner-only, no data effect |
| S4 | No baseline security headers | Fixed: `next.config.ts` and `serve-media.ts` |
| S5 | View counts (FR-BLOG-19) have no rate limit; a script can inflate them | Accepted by design: FR-BLOG-19 stores no visitor data, and counts carry no trust |
| S6 | `rate_limit` kept raw-IP rows indefinitely | Fixed in #121: daily purge (ADR-0043) |

## Privacy

| Check | Result |
|---|---|
| `/privacy` states what is collected, why, for how long, and how to delete it | Pass (#121) |
| Every stated period is enforced: cookie lifetimes in code, daily purge (ADR-0043) | Pass |
| No analytics; view counts store no visitor data | Pass |

## Third parties

| Check | Result |
|---|---|
| No render-blocking third-party resource on `/`, `/blog`, a post, `/moments`, `/privacy`, `/login` | Pass: the only external URLs are GitHub and LinkedIn anchors |
| Webfonts self-hosted and subsetted | N/A: the site uses system font stacks |

## Accessibility

Pending: the second #17 slice.
