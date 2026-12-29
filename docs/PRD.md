# Personal Site — Product Requirements

> v0.80 · 2026-12-29 · Draft
> History: `git log -- docs/PRD.md`.
> Open requirements and standing rules. No feature ships without an entry here.
> Shipped requirements: [shipped-requirements.md](shipped-requirements.md). Tables: [data-model.md](data-model.md).
> When a release ships, its FR rows move to `shipped-requirements.md` unchanged. FR ids are never reused.

---

## 1. Positioning

Two independent sites: a restrained professional page, and a personal site behind a quiet entrance (ADR-0044).

### 1.1 Audiences

| ID | Audience | Goal | Entry | Priority |
|---|---|---|---|---|
| P1 | Recruiters, professors, peers | Judge credibility in 30 seconds | Professional page | Highest |
| P2 | Friends | Follow what the owner is doing | Moments, life list, gallery | High |
| P3 | Strangers | Arrive via one post or photo | Personal site | Medium |
| P4 | Owner | Record and publish from anywhere | Admin | Highest |

### 1.2 Success criteria

- A P1 visitor can state who the owner is, what they do, what they built.
- Publishing from a phone takes under 5 minutes. Verified from v1.5; v1 verifies publishing on a desktop browser.
- The site is still updated six months after launch.

### 1.3 Design principles

1. **Two personas.** Formal outer layer, personal inner layer, visually distinct.
2. **Mobile-first.** The admin is designed to write on. The admin is accepted on a desktop browser and on a phone. Admin layouts stay fluid: no fixed widths and no hover-only actions.
3. **Content first.** No effect delays first paint or disrupts reading.
4. **Low maintenance cost.** Fewer features over heavier process.
5. **Reachable from mainland China.** See 6.1.
6. **Seams only at identified change points.** See `architecture.md` section 1.

---

## 2. Scope

Releases ship in the order below and carry no calendar dates. Milestones and exit conditions: `ROADMAP.md`.

### 2.1 v1

Shipped. Scope and requirements: [shipped-requirements.md](shipped-requirements.md).

### 2.2 v1.5

Shipped. Scope and requirements: [shipped-requirements.md](shipped-requirements.md). Everything else once planned for v1.5 is in section 2.7.

### 2.3 v2

Owner publishing only. Life list: films and series, books, games, music, and collections, with the owner's scores and recommendation lines · cover and metadata fetch. Places are not a category; the gallery shows them (FR-GALLERY-10).

- The life list's interface is Chinese. The homepage and the blog stay English (OQ-11).
- Pages use the current restrained style until every category works. Then each public page takes a display of its own, with motion, in one go (owner decision, 2026-12-28). It is part of v2, not of v3.
- Categories ship one at a time, films and series first. Requirements: section 4.4. Milestones: `ROADMAP.md`.
- An ADR defines the fields and tables before any migration.

### 2.4 v2.5

Gallery, browsed by place · travel map · dark mode · visitor registration and login (email code, GitHub, Google; reuses the v1 owner authentication system) · polymorphic comments · visitor ratings and short reviews · anti-spam and moderation · self-service account deletion · whisper inbox · update subscriptions.

### 2.5 v3 — Visual identity

One approved visual direction (OQ-02) applied to the homepage, blog, Moments, and gallery. The life list has its own displays since v2 (section 2.3); v3 adds film stills to it (FR-LIFE-17). v3 follows v2.5 so the direction is set once, against every content type. Until then public pages use the current restrained tokens and layout shells (ADR-0029). The owner writes the final homepage copy at this point (FR-HOME-11).

### 2.6 Out of scope, all versions

- Multi-user publishing. Owner only.
- Two-way messaging. Whispers run visitor to owner.
- ICP filing and mainland hosting. Slower mainland access is accepted.
- Visibility tiers. The `visibility` column is reserved so adding them needs no restructuring. Media for any non-public content follows ADR-0022: the permission check runs before any cache.
- Native app. Responsive web only.

### 2.7 Deferred until needed

Not planned for a release. Each item returns through a PRD change when its condition is met. FR rows carry the version `Later`.

| Item | Requirement | Reopen when |
|---|---|---|
| Personal site on its own domain | FR-SITE-04 | The owner buys the domain |
| Homepage without `Writing` and the recent posts | FR-SITE-05 | The owner asks; decided at the latest when FR-SITE-04 starts |
| Share metadata, RSS, and sitemap of the personal site | FR-BLOG-23, FR-BLOG-12, FR-BLOG-24 | Together with FR-SITE-04 |
| Homepage editing in the admin | FR-HOME-08 | The homepage copy changes three times within a month |
| Scheduled publishing | FR-ADMIN-33 | The owner first needs to schedule a post |
| Math | FR-BLOG-08 | The first post with a formula |
| Light Markdown, place, and mood in Moments | FR-MOMENT-03, FR-MOMENT-04 | More than 30 moments |
| Infinite scroll in Moments | FR-MOMENT-06 | More than three pages of moments |
| Opening the admin without a connection | None yet | The owner often starts writing offline |
| Full-text search | FR-BLOG-09 | More than 30 posts |
| Post series | FR-BLOG-10 | The first series |
| Locale navigation | FR-HOME-09 | The English homepage copy is final and another language has known readers |
| Scheduled Steam sync, film awards, and colours taken from covers | None yet | A v3 display uses them |

---

## 3. Information architecture

### 3.1 Sitemap

`/` is the professional page. Every other page belongs to the personal site, including `/admin` and `/login`. Each site has its own privacy notice.

| URL | Page | Version | Notes |
|---|---|---|---|
| `/` | Homepage | v1 | Formal CV style |
| `/blog` | Blog list | v1 | Paginated, tag filter |
| `/blog/[slug]` | Post detail | v1 | Slug from title, frozen after publish |
| `/blog/tags/[tag]` | Tag archive | v1 | |
| `/admin` | Admin home | v1 | Auth required |
| `/admin/posts` | Post management | v1 | List, create, edit, delete |
| `/admin/posts/[id]/edit` | Editor | v1 | |
| `/admin/media` | Media library | v1 | |
| `/admin/moments` | Moment management | v1 | Composer, list, edit, delete |
| `/moments` | Moments | v1 | Reverse-chronological feed |
| `/life` | Life list overview | v2 | In progress, latest finished, categories, and stats. Chinese interface |
| `/life/movies` `/life/books` `/life/games` `/life/music` | Category lists | v2 | Cover-led card grid. `/life/movies` also holds series, documentaries, and anime |
| `/life/lists/[id]` | One collection or playlist | v2 | FR-LIFE-13 |
| `/life/years/[year]` | One year by day | v2 | FR-LIFE-07. What was finished on each day |
| `/life/[category]/[id]` | One entry, opened as a card | v2 | FR-LIFE-19, ADR-0047. Not a detail page (FR-LIFE-03) |
| `/gallery` | Gallery | v2.5 | Browsed by place (FR-GALLERY-10) |
| `/gallery/[category]` | Category gallery | v2.5 | landscape / portrait / documentary |
| `/gallery/[id]` | Single photo | v2.5 | Large view, EXIF, story |
| `/whisper` | Whisper form | v2.5 | |
| `/privacy` | Homepage privacy notice | v1.5 | PRD 6.5, FR-SITE-01. Linked from the homepage only |
| `/blog/privacy` | Personal site privacy notice | v1.5 | PRD 6.5. Linked from every personal page's footer. It was at `/privacy` in v1 |
| `/login` | Login | v1 | Owner only until v2.5, which opens it to visitors |
| `/api/*` | API routes | v1 | |
| `/rss.xml` `/sitemap.xml` | Feed and index | Later | On the personal domain only |

**URLs are permanent once published.** Changing one breaks inbound links and search indexing. Personal addresses on `fangmingluan.com` are the exception: they are temporary, neither shared nor indexed, and end when the personal site moves (FR-SITE-04).

### 3.2 Public hosts and locale paths

- `fangmingluan.com` is for the professional page only.
- The personal site gets its own domain: the blog with every technical post, Moments, the life list, the gallery, and the admin. Until then it stays at its current paths. No subdomain of `fangmingluan.com` is used.
- The visual system of the personal site ships in v3 (section 2.5).
- English is the primary locale and has no path prefix.
- Future locales use lowercase BCP 47 path prefixes: `/zh-hans`, `/zh-hant`, `/ja`, and `/fr`.
- The personal site follows the same locale convention, with one exception: the life list is in Chinese at `/life`, without a prefix (ADR-0047).
- Language selection never redirects implicitly from browser settings.
- Translations may ship independently. Related translations use an internal association rather than a shared slug requirement.

See ADR-0007 for locale paths, ADR-0047 for the life list, and ADR-0044 for the hosts.

### 3.3 Hidden entrance

Must not distract P1 visitors; must reward curiosity. It is the only link from the professional page to the personal site, apart from `Writing` while that section stays (FR-SITE-05).

- Homepage footer, small unlabelled glyph.
- Subtle response on hover or long press.
- 600–900ms full-page transition, not a standard navigation.
- Targets `/blog` until the personal site has its own domain, then that domain.
- The personal site uses a different visual language and has no link back.
- Keyboard reachable, `aria-label` present.

---

## 4. Functional requirements

`FR-<module>-<n>`. Each row carries its acceptance criteria. This section lists open requirements only; shipped rows are in [shipped-requirements.md](shipped-requirements.md).

### 4.1 Homepage (FR-HOME)

Serves a 30-second judgement: dense, clearly ranked, no background animation, no autoplay video.

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-HOME-08 | Homepage content editable in admin | Later | Hardcoded in v1 |
| FR-HOME-09 | Locale navigation | Later | Explicit navigation between available locale paths; see ADR-0007 |
| FR-HOME-11 | Final homepage copy and site icon | v3 | The owner writes Profile, Experience, Selected Projects, and Skills once, in final form, after the business features are complete (#130). Until then the `Placeholder` blocks and the temporary icon stay; no interim copy is published |

**Placeholder rule, v0.21.** The build phase prioritises the site over its copy. Undecided content renders one visibly labelled `Placeholder` block. It never renders invented, sample, or lorem-ipsum copy. A placeholder must be identifiable at a glance and by searching for `Placeholder`. This rule replaces the earlier rule that empty sections stay unpublished.

Homepage sections use the `placeholders` list in `src/features/home/content.ts`. The current list is `Profile`, `Experience`, `Selected Projects`, and `Skills`. Removing an entry hides that section. `Writing` stays for now (FR-SITE-05).

Section order, headings, navigation labels, and typography: `shipped-requirements.md`.

### 4.2 Blog (FR-BLOG)

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-BLOG-08 | Math | Later | KaTeX |
| FR-BLOG-09 | Full-text search | Later | Client-side; revisit past 100 posts |
| FR-BLOG-10 | Post series | Later | Previous and next within a series |
| FR-BLOG-11 | Comments | v2.5 | See 4.6 |
| FR-BLOG-12 | RSS | Later | Ships with FR-SITE-04. `/rss.xml` lists published posts, newest first, with title, link, summary, and date. A standard feed reader can subscribe |
| FR-BLOG-23 | Share metadata of the personal site | Later | Ships with FR-SITE-04. A shared link to a post or Moments shows a title, a description, and an image. A post uses its title, summary, and cover; a page without an image uses one site default. A draft exposes nothing. The homepage has its own (FR-HOME-12) |
| FR-BLOG-24 | Sitemap | Later | Ships with FR-SITE-04. `/sitemap.xml` lists published public pages only |

### 4.3 Moments (FR-MOMENT)

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-MOMENT-03 | Light Markdown | Later | Bold, link, line break only |
| FR-MOMENT-04 | Optional place and mood | Later | Plain-text place label. When an attached image has GPS coordinates, suggest a place name; the owner edits it, for example to "Mount Vesuvius", before publishing. Only the label is public, never coordinates. The reverse-geocoding service needs an ADR |
| FR-MOMENT-06 | Infinite scroll | Later | |
| FR-MOMENT-07 | Comments | v2.5 | |

### 4.4 Life list (FR-LIFE)

All categories share one structure and one component set, discriminated by `type`. See ADR-0002.

The Chinese title leads, and the original title follows when it differs. Empty values are left out: no "unknown" and no zero.

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-LIFE-01 | Cover-led card grid | v2 | Missing covers use a placeholder without breaking layout |
| FR-LIFE-02 | Status: done, in progress, wishlist, dropped | v2 | Filterable. A dropped work keeps its score and is not counted as done |
| FR-LIFE-03 | Item detail page | Dropped | Owner decision, 2026-12-26: no category has a detail page. An entry opens in place, as a recommendation rather than an encyclopedia entry |
| FR-LIFE-04 | Rating scale | v2 | Integer from 1 to 10. Empty is allowed and is not zero |
| FR-LIFE-05 | Owner's recommendation line | v2 | Short, casual, and written by the owner. It is the centre of an entry; catalogue text never replaces it. Replaces the split into short and long review |
| FR-LIFE-06 | Sort and filter | v2 | Rating, completion date, year, tag |
| FR-LIFE-07 | Stats overview | v2 | Count per year, average, distribution |
| FR-LIFE-08 | Automatic cover and metadata fetch | v2 | Title entry populates cover, year, creator. The year of a book is its first publication, which no source gives, so the owner types it |
| FR-LIFE-09 | Extra fields for places | Dropped | Owner decision, 2026-12-27: places are not a life-list category. The gallery shows them (FR-GALLERY-10) |
| FR-LIFE-10 | Travel map view | v2.5 | Visited places highlighted, taken from the gallery |
| FR-LIFE-11 | Visitor ratings and short reviews | v2.5 | See 4.6 and OQ-12 |
| FR-LIFE-12 | Music | v2 | Songs, classical works, and playlists. The owner adds songs by search, or pastes several Apple Music song links at once. Playlist pages are not read (ADR-0046). Songs show as rows of text, and a playlist as a silent record with every song listed beside it; Apple covers wait for the owner's decision on Apple's badge |
| FR-LIFE-13 | Collections | v2 | Ranked or unranked sets, such as five favourite Japanese novels. A set is laid out in the open; visitors never page from tenth to first. All its works come from one category, whose page links to it. A set without works is not public. A set of films or games is one poster: with ranks, a better work is never smaller than the next. A set of books is a shelf |
| FR-LIFE-14 | Repeat experiences | v2 | Each viewing, reading, or playthrough keeps its own date and city. Adding one takes a single action and never overwrites an earlier date |
| FR-LIFE-15 | Games | v2 | The owner's score alone ranks a game; hours are extra data. A long-running game has its own status and its own joined and left dates. Leaving one does not change its score |
| FR-LIFE-16 | Classical works | v2 | A track shows the composer, the work's Chinese name, its familiar name, catalogue numbers, year, and country. A value the owner typed is never overwritten. Works stand on strings, one per composer, at the year they were written |
| FR-LIFE-17 | Film stills | v3 | The owner uploads stills for a film and orders them. Moved from v2 by the owner on 2026-12-29, so v2 ships first |
| FR-LIFE-18 | Life list home | v2 | `/life` shows what is in progress, the latest finished entries, every category with its number of entries, also an empty one, and the latest year |
| FR-LIFE-19 | Entry address | v2 | Each entry has one permanent address that opens its card. Opened from a page, the card appears over it, and Back returns to the same scroll position and filters. Opened directly, the category list stands behind the card. See ADR-0047 |

Sources, their fallbacks, and the credit each one needs: ADR-0046. Fetched covers MUST be stored locally, never hotlinked: external links expire and are unreliable from mainland China. Douban has no public API.

### 4.5 Gallery (FR-GALLERY)

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-GALLERY-01 | Categories: landscape, portrait, documentary | v2.5 | Extensible |
| FR-GALLERY-02 | Masonry or grid at original aspect ratio | v2.5 | No layout shift |
| FR-GALLERY-03 | Progressive loading | v2.5 | blurhash or LQIP |
| FR-GALLERY-04 | Fullscreen viewer | v2.5 | Keyboard and gesture navigation |
| FR-GALLERY-05 | EXIF display | v2.5 | Camera, lens, aperture, shutter, ISO, focal length, date |
| FR-GALLERY-06 | Per-photo story | v2.5 | Optional, hidden when empty |
| FR-GALLERY-07 | Albums | v2.5 | Trip photos group together |
| FR-GALLERY-08 | Responsive multi-size output | v2.5 | Phones never load the 4000px original |
| FR-GALLERY-09 | Watermark, right-click protection | v2.5 | Pending, OQ-07 |
| FR-GALLERY-10 | Browse by place | v2.5 | One list of places beside the photos of the chosen place. On a phone the list becomes a strip above the photos |

### 4.6 Accounts and interaction (FR-AUTH / FR-SOCIAL)

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-AUTH-02 | GitHub login | v2.5 | Secondary method; verify mainland reachability before release |
| FR-AUTH-03 | Google login | v2.5 | Secondary, labelled as needing network access |
| FR-AUTH-06 | Self-service account and data deletion | v2.5 | GDPR, see 6.5 |
| FR-SOCIAL-01 | Comments on posts, moments, items, photos | v2.5 | One polymorphic implementation |
| FR-SOCIAL-02 | Threaded replies | v2.5 | One level only |
| FR-SOCIAL-03 | Owner can delete or hide any comment | v2.5 | Single admin action |
| FR-SOCIAL-04 | New-comment notification | v2.5 | Email or admin badge |
| FR-SOCIAL-05 | Visitor rating and short review on items | v2.5 | Shown separately from the owner rating |
| FR-SOCIAL-06 | Whispers: private messages to the owner | v2.5 | Anonymous allowed, with abuse protection |
| FR-SOCIAL-07 | Email notification for new posts | v2.5 | One-click unsubscribe |
| FR-SOCIAL-09 | Anti-spam: rate limits, word filter, moderation switch | v2.5 | See 6.4 |

### 4.7 Admin (FR-ADMIN)

A new screen is accepted on a desktop browser and on a phone, as the shipped ones are.

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-ADMIN-12 | Item entry with cover fetch | v2 | On a phone or a desktop, the owner searches a title, picks the work, adds status, score, date, and recommendation line, and saves in under a minute. The entry is public at once. A work already in the list opens its entry instead of a second one. An entry can be typed by hand when no source has the work. A stale edit is refused |
| FR-ADMIN-13 | Batch photo upload with EXIF extraction | v2.5 | |
| FR-ADMIN-14 | Comment and whisper moderation | v2.5 | |
| FR-ADMIN-34 | Collection editor | v2 | The owner adds entries from the list, orders them, and writes a note for each. Ordering works with buttons on a phone. Playlists use the same editor, which also takes up to 50 pasted Apple Music song links at once; new songs join the life list, known ones are reused |
| FR-ADMIN-35 | Covers in the media library | v2 | The library shows the owner's uploads first; fetched covers are behind a filter. Post and Moments image pickers never offer covers. Deleting a used cover names its entry and asks twice |
| FR-ADMIN-33 | Scheduled publishing | Later | Split from FR-ADMIN-07 |

### 4.8 Two sites (FR-SITE)

The professional page and the personal site are independent. See 3.2 and ADR-0044. FR-SITE-01 to FR-SITE-03 are shipped.

The owner shares no personal link before the personal site has its own domain (FR-SITE-04).

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-SITE-04 | Personal site on its own domain | Later | Personal pages, the admin, sign-in, the media source, and the mail sender use the new domain. The hidden entrance opens it. Old personal addresses on `fangmingluan.com` return not found, without a redirect. The owner signs in and adds the admin to the home screen once more |
| FR-SITE-05 | Homepage without `Writing` | Later | The `Writing` section, its navigation label, and the recent posts are gone; this ends FR-HOME-06. The hidden entrance (3.3) is then the only link to the personal site |
| FR-SITE-06 | Personal site navigation | v2 | The blog, Moments, and the life list link to each other. In v1.5 no public page links to Moments |

---

## 5. Data model

Moved to [data-model.md](data-model.md), including the v1 field contract that was section 5.1.

---

## 6. Non-functional requirements

### 6.1 Mainland China accessibility

NFR-CN-01 to NFR-CN-06, NFR-CN-08, and NFR-CN-09 are preventive and blocking. NFR-CN-07 and NFR-CN-10 are recorded, not required to pass; see ADR-0020.

| ID | Rule | Reason |
|---|---|---|
| NFR-CN-01 | No Google Fonts, `fonts.googleapis.com`, `fonts.gstatic.com` | Blocked; render-blocking stylesheet stalls the page. Self-host fonts and subset CJK |
| NFR-CN-02 | No Google Analytics, reCAPTCHA, Tag Manager | Blocked; slows every page |
| NFR-CN-03 | Google login is never the only or default method | Mainland visitors hang. Secondary placement, with a warning |
| NFR-CN-04 | Primary login is a 6-digit email code, not a magic link | Chinese mail providers rewrite external links. Configure SPF, DKIM, DMARC; prompt users to check spam |
| NFR-CN-05 | Custom domain required; never expose provider domains such as `*.vercel.app` or `*.workers.dev` | Provider domains may be unreliable in mainland China |
| NFR-CN-06 | Image CDN uses a custom domain, not `*.r2.dev` | Same |
| NFR-CN-07 | Record mainland reachability of every third-party script before launch; a known block rejects it | Comments, analytics, maps, fonts, emoji: any one breaks the page |
| NFR-CN-08 | First paint never depends on third-party resources | The body renders even if a third party is down |
| NFR-CN-09 | No ICP filing; 2–5s first paint accepted | Filing needs a domestic entity, and personal filings forbid interactive features |
| NFR-CN-10 | A mainland load-and-browse test is recorded before launch when a tester is available. Register, log in, and comment join the test in v2.5 | The only reliable verification |

Cloudflare Workers is the production platform (ADR-0009). Provider domains are development evidence only; production requires custom domains; mainland China tests are recorded under ADR-0020.

### 6.2 Performance

- LCP under 1.5s in the UK, under 5s in mainland China.
- Lighthouse performance 90+ desktop, 80+ mobile.
- Images: multiple sizes, lazy-loaded, explicit dimensions. Never serve originals.
- First-load JS under 200KB gzipped.

### 6.3 Responsive and compatibility

- Breakpoints 375 / 768 / 1024 / 1440. Public pages are verified at every breakpoint in v1. The admin is verified at 1024 and 1440 in v1, and at 375 and 768 from v1.5.
- Two most recent major versions of Chrome, Safari, Edge, Firefox, including iOS Safari.
- Minimum touch target 44×44px on public pages in v1, and in the admin from v1.5.

### 6.4 Security and anti-spam

- Admin routes are authorised server-side, never by hiding UI.
- Escape or sanitise all user-submitted content before rendering.
- Rate-limit comments, whispers, and login-code sends (3 per minute per IP).
- Validate real file type and size on upload; remove GPS from the stored file and verify the removal on the server (ADR-0021).
- CSRF protection on sensitive operations.
- Secrets live in environment variables, never in the repository.

### 6.5 Privacy and compliance (GDPR applies)

- Each site's privacy notice states what is collected, why, for how long, and how to delete it. Every stated period is enforced in code: cookie lifetimes, and a daily purge of rate-limit rows older than a day and expired sign-in codes and sessions (ADR-0043).
- Users can delete their account and all data themselves.
- Analytics MUST be cookie-free, so no consent banner is required. View counts (FR-BLOG-19) store no visitor data.
- The `visitor_id` cookie (FR-BLOG-20) is a random identifier set only when a visitor likes a post, kept for one year, and used only to remember that visitor's likes. It is strictly necessary for the feature the visitor uses, so it needs no consent banner. The personal site's notice lists it.
- Identifiable people in photographs require usage permission.

### 6.6 Budget

Target £15–70 per year. Server-side code highlighting exceeds the 10 ms per-request CPU limit on Workers Free. Production stays on Workers Free after the public blog ships; only an exceeded-CPU outcome triggers the upgrade or cached public HTML, and v1 does not wait for it; see ADR-0019 and ADR-0042. Development and preview stay on the free plan.

| Item | Choice | Cost |
|---|---|---|
| Domain | Cloudflare Registrar / Namecheap | £10–15 / year each; a second one with FR-SITE-04 |
| Hosting | Cloudflare Workers Free; Workers Paid if ADR-0042's trigger fires | $5 / month once on Paid; development and preview stay free |
| Database | Cloudflare D1 Free | Free; 500MB per database and 5GB per account |
| Image storage | Cloudflare R2 | Free under 10GB, no egress fees |
| Email | Resend free tier | 3000 / month |
| Analytics | None in v1 | Free |

Gallery growth will exceed the R2 free tier; overage is ~$0.015/GB/month.

### 6.7 Backup

- The production database is exported to private storage every week and kept for 90 days (ADR-0049).
- The admin home shows the date of the newest export and warns when it is older than 8 days.
- A restore from an export is rehearsed before the owner enters real life-list entries. D1 Time Travel alone reaches back 7 days on Workers Free.
- An export leaves out sessions, sign-in codes, and rate-limit rows, so it never outlives the periods in 6.5.

---

## 7. Technology

`Confirmed` choices are implementation defaults. `Provisional` choices follow the validation boundary named in their decision.

| Layer | Choice | Version | Status | Decision |
|---|---|---|---|---|
| Framework | Next.js App Router | 16.x | Confirmed | One application for pages, server routes, and admin |
| Language | TypeScript, strict mode | Current compatible | Confirmed | Required for all application code |
| Styling | Tailwind CSS plus custom CSS | v4 | Confirmed | Utilities for admin; custom CSS is allowed for the public visual system |
| Components | shadcn/ui and Radix | Current compatible | Confirmed | Admin UI and public interactive controls; public content layout stays custom CSS. See ADR-0034 |
| Database | Cloudflare D1 | Current managed service | Confirmed | Relational source of truth through a Workers binding; see ADR-0009 |
| Data access | Handwritten SQL through the D1 binding | D1 Workers API | Confirmed | Use versioned SQLite migrations and typed prepared statements; see ADR-0012 |
| Authentication | Better Auth with email OTP | Current compatible | Confirmed | Six-digit email codes and database sessions; see ADR-0004 |
| Object storage | Cloudflare R2 on a custom domain | Current managed service | Confirmed | Store all uploaded media behind the project domain |
| Image pipeline | Cloudflare Images on delivery; GPS removal in the Worker at upload | Images Free | Confirmed | ADR-0021; `cf.image` from an Access-protected source domain per ADR-0022 |
| Content | Versioned TipTap JSON in D1 TEXT | Schema v2 | Confirmed | JSON is authoritative; HTML and Markdown are derived exports; see ADR-0010 |
| Editor | TipTap | 3.x candidate | Confirmed | Use the schema in `article-content-schema.md`; validate the exact package release during implementation |
| Email | Resend | Current managed service | Confirmed | v1 requires verified code delivery to the owner mailbox. The release that opens login to visitors requires successful code delivery to QQ Mail and 163 Mail; see ADR-0016 |
| Hosting | Cloudflare Workers | Current managed service | Confirmed | Use Workers for production and Worker Previews for branches; see ADR-0009 and ADR-0015 |
| Next.js runtime adapter | vinext; OpenNext fallback | Current compatible | Confirmed | vinext passed Issue #29 compatibility, preview, and rollback checks; use OpenNext only for a documented blocker |
| Analytics | None in v1 | — | Confirmed | Reconsider in v3 (OQ-13) |
| Code quality | ESLint, Prettier, Husky, lint-staged | Current compatible | Confirmed | Run local checks before user commits |
| CI | GitHub Actions | — | Confirmed | Run lint, type checks, tests, and a production build on every PR |
| Motion | Motion | Current compatible | Provisional | Confirm after OQ-02 defines the visual direction |

Workflow: `CONTRIBUTING.md`. AI rules: `AGENTS.md`.

---

## 8. Open questions

| ID | Question | Impact | Decide by |
|---|---|---|---|
| OQ-01 | Resolved: `fangmingluan.com` is the formal host; `life.fangmingluan.com` is reserved for personal content. Revised: the personal site gets its own domain instead | Site, email, SEO | Closed 2026-09-01; revised 2026-12-27 by ADR-0044 |
| OQ-02 | Partially resolved: formal pages are restrained; personal pages may use an opening sequence, expressive colour, and richer motion. Exact references, palette, type, and motion remain open for the personal space; formal-host type is fixed in section 4.1 | All design work | Issue #66, before the v1 visual pass in Issue #68. The personal-space system is confirmed again before personal-space implementation |
| OQ-03 | Resolved: TipTap JSON with a mobile rich-text editor and React renderer | FR-BLOG-13, FR-ADMIN-03 | Revised 2026-09-03; ADR-0010 supersedes ADR-0005 |
| OQ-04 | Resolved: ten-point integer | FR-LIFE-04 data type | Closed 2026-12-27; decided by the owner 2026-12-24 |
| OQ-05 | Resolved: v1 is English-only and unprefixed; future locales use explicit path prefixes | FR-HOME-09, architectural | Closed 2026-09-01; ADR-0007 |
| OQ-06 | Resolved: every repeat keeps its own date and city | FR-LIFE-14; a separate table, defined by a v2 ADR | Closed 2026-12-27 |
| OQ-07 | Watermark or right-click protection | FR-GALLERY-09 | Before v2.5 |
| OQ-08 | Resolved: do not publish a CV in v1; add it after the source document is complete and reviewed | FR-HOME-05 | Closed 2026-09-01 |
| OQ-09 | Resolved: build against a fixed content structure and add source content incrementally; no v1 bulk import | Content preparation | Closed 2026-09-01; `launch-content.md` |
| OQ-10 | Allow fully anonymous whispers | FR-SOCIAL-06 | Before v2.5 |
| OQ-11 | Resolved: the life list's interface is Chinese, at `/life` on the personal site. The homepage and the blog stay English | Routes, locale paths; section 3.2 | Closed 2026-12-28 |
| OQ-12 | Where visitor ratings and comments on an entry appear, now that entries have no page | FR-LIFE-11, FR-SOCIAL-01, FR-SOCIAL-05 | Before v2.5 |
| OQ-13 | Traffic analytics: a cookie-free service or none. Google Analytics needs an ADR that revises NFR-CN-02 and section 6.5 | Section 7, both privacy notices | Before v3. Deferred by the owner on 2026-12-27 |
| OQ-14 | Resolved: the personal privacy notice shows its own contact mailbox, without the owner's name and different from the homepage's. It is set as `contactEmail` in `src/config/site.ts` | FR-SITE-02 | Closed 2026-12-27 |
| OQ-15 | Whether a public score appears beside the owner's. Proposed: store it and do not show it | FR-LIFE-01, FR-LIFE-08 | End of v2 M2, with ten real entries |
| OQ-16 | Resolved: each entry has its own address, which opens its card | FR-LIFE-19; ADR-0047 | Closed 2026-12-28; decided by the owner |
