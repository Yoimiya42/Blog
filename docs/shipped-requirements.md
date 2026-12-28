# Shipped Requirements

> v1, validated 2026-12-22 (#19). v1.5, accepted 2026-12-27 (#50).
> These requirements are live and still bind. Open requirements: [PRD.md](PRD.md). FR ids are shared: each id lives in one of the two files. Section numbers refer to `PRD.md`.

Read the row of the feature you change. When a release ships, its rows move here from `PRD.md` unchanged.

## v1 scope

Homepage · blog (list, detail, tags) · admin (write, upload, publish) accepted on desktop browsers · `fangmingluan.com` · deployment · owner login (email code, 30-day session) · hidden entrance · Moments feed and composer (FR-MOMENT-01, 02, 08; FR-ADMIN-11), and post categories, view counts, anonymous post likes, and post language versions (FR-BLOG-18 to 22), added at the owner's request.

Excluded: the visual identity (section 2.5), life list, gallery, the rest of Moments (light Markdown, place and mood, infinite scroll), visitor login, comments, ratings, whispers, subscriptions, dark mode, i18n of the interface and locale-prefixed routes (FR-BLOG-22 marks content languages only).

## v1.5 scope

Two sites: the homepage has its own privacy notice, and the personal site names no owner, does not link to the homepage, and is not indexed (FR-SITE-01 to 03) · homepage share metadata and a temporary icon (FR-HOME-12, FR-HOME-10) · the admin on a phone: home-screen entry, navigation and lists, editor toolbar, whole posts, fast Moments, and unsent text kept on the device (FR-ADMIN-15, 31, 09, 32, 10; FR-MOMENT-05). Owner publishing only.

The owner accepted the phone admin on a real phone. The record does not confirm an Android phone (#50).

## Homepage (FR-HOME)

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-HOME-01 | Name, one-line identity, contact entry | v1 | Above the fold on a portrait phone |
| FR-HOME-02 | Education (UCL BSc CS) | v1 | School, degree, dates, optional GPA and highlights |
| FR-HOME-03 | Projects and experience | v1 | Title, dates, stack, one-line outcome, link |
| FR-HOME-04 | Skills by category | v1 | No percentage bars |
| FR-HOME-05 | Contact and external links | v1 | Email, GitHub, LinkedIn; no CV in v1 |
| FR-HOME-06 | Three most recent posts | v1 | |
| FR-HOME-07 | Hidden entrance | v1 | See 3.3 |
| FR-HOME-10 | Temporary site icon | v1.5 | `/favicon.ico` no longer returns 404; browser-tab and home-screen sizes exist. The icon is visibly temporary. Replacing it changes image files only |
| FR-HOME-12 | Homepage share metadata | v1.5 | A shared link to the homepage shows a title, a description, and an image. The image is a site default |

The v1 homepage uses this fixed order.

| Order | Visible heading | Content |
|---:|---|---|
| 1 | None | Name, identity line, location, and primary contact actions |
| 2 | `Profile` | Short biography, focus, and current objective |
| 3 | `Education` | Institution, degree, dates, and selected details |
| 4 | `Experience` | Employment, research, and relevant organisations |
| 5 | `Selected Projects` | Two to four representative projects |
| 6 | `Skills` | Languages, frameworks, and tools grouped by category |
| 7 | `Writing` | Up to three latest published technical posts |
| 8 | `Contact` | Email, GitHub, and LinkedIn |

Primary navigation labels are `Profile`, `Experience`, `Projects`, `Writing`, and `Contact`. Source status is tracked in `launch-content.md`.

Formal-host typography uses the device system font stack and loads no webfont. Tokens live in `src/styles/formal.css`. A later webfont must be self-hosted and subsetted under NFR-CN-01.

The placeholder rule stays in `PRD.md` section 4.1.

## Blog (FR-BLOG)

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-BLOG-01 | Post list, reverse-chronological, paginated | v1 | 10 per page; title, summary, date, tags, reading time. Visitors switch between the full view (FR-BLOG-15) and the compact view (FR-BLOG-16) with two icon buttons beside the page title, each with a tooltip and an accessible name; the choice persists per browser and defaults to full. The page never renders one view and then swaps to the other. Tag archives use the same views |
| FR-BLOG-02 | Post detail | v1 | CJK typography at line-height 1.75+, 17–18px |
| FR-BLOG-03 | Code highlighting | v1 | Python, TS, Java, C, C++, Go; language label, copy button. C++ uses the C grammar (ADR-0028) |
| FR-BLOG-04 | Tags and tag archive | v1 | Many tags per post, at most 10. The owner enters comma-separated tag names in the post form; an unknown name creates the tag. Archives list published posts only |
| FR-BLOG-05 | Table of contents | v1 | Sidebar with scroll spy; collapsed on mobile |
| FR-BLOG-06 | Draft and published states | v1 | Drafts hidden from lists, reachable by preview link |
| FR-BLOG-07 | Images | v1 | Lazy-loaded, explicit dimensions, click to enlarge |
| FR-BLOG-13 | Structured article content | v1 | Store only versioned TipTap JSON; validate it against `article-content-schema.md`; treat HTML and Markdown as derived exports |
| FR-BLOG-14 | Post cover | v1 | One optional library image per post, set in FR-ADMIN-28. Rendered with explicit dimensions and the `Media` alt text. Used by the list views only; the post page is unchanged. A deleted image leaves the post without a cover |
| FR-BLOG-15 | Full list view | v1 | Posts in date order in a uniform card grid: two columns from the 40rem breakpoint, one below. Every card has the same structure inside a bordered container: a 16:9 cover, category, date (FR-BLOG-21) and reading time, title, a summary clipped to two lines, tags, view and like counts, and the language marker (FR-BLOG-22). A post without a cover shows a placeholder of the same size with its title in the serif face. The card is one link; tags remain separate links. On the blog index, pinned posts (FR-BLOG-17) appear above the grid on page 1 and are left out of the grid |
| FR-BLOG-16 | Compact list view | v1 | Grouped by publication year, newest first, with the year shown once. Each row shows the `MM-DD` date close beside the title. One vertical line joins every row's dot within a year. Tags and reading time are hidden. Hover or keyboard focus highlights the row and reveals the summary under the title. On touch, the first tap reveals the summary and the second opens the post |
| FR-BLOG-17 | Pinned posts | v1 | The owner pins up to 3 posts (FR-ADMIN-29); the most recently pinned comes first. Page 1 of the blog index full view shows published pinned posts above the grid as wide cards: cover beside the text, larger title, full summary, tags, and a pin mark. The grid and its pagination leave them out. The compact view and tag archives list them in date order. A pinned draft keeps its pin and is hidden from visitors |
| FR-BLOG-18 | Post category | v1 | Each post has one category from the owner's category list (FR-ADMIN-30). The list stays small by design; topics come from tags. Set in the publish dialog (FR-ADMIN-07); publishing and updating a published post require it. Cards and the post page show its name. No category archive yet |
| FR-BLOG-19 | View count | v1 | Each opening of a published post page adds one view, recorded from the browser after load. No cookie, IP, or other personal data is stored. Cards and the post page show the count |
| FR-BLOG-20 | Anonymous likes | v1 | Any visitor likes or unlikes a published post from the post page, once per browser. The browser is identified by a random `visitor_id` cookie set on the first like only. Likes are limited to 30 per minute per IP. Cards and the post page show the count. See ADR-0037 |
| FR-BLOG-21 | Publication date display | v1 | Cards and the post page show the publication date only, never the update date. Within 7 days of publication it is relative: `28 minutes ago`, `12 hours ago`, `3 days ago`; after that `25 Nov 2026`. The browser refreshes a relative date after load. The compact view keeps `MM-DD` (FR-BLOG-16) |
| FR-BLOG-22 | Post language versions | v1 | Each post has one content language: `zh-Hans`, `zh-Hant`, `en`, or `ja`. A post may be a translation of another post; the original and its translations form one group with at most one post per language. The marker lists the languages of the group's published versions with each language's own short label (`简`, `繁`, `EN`, `日`), never a name translated into the interface language. A post written in one language shows that language only. The list views show one card per group, the original while it is published; the post page links to the other published versions. Language and translation are set in the publish dialog (FR-ADMIN-07); publishing requires a language. See ADR-0038 |

## Moments (FR-MOMENT)

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-MOMENT-01 | Reverse-chronological feed | v1 | `/moments` lists moments newest first, 20 per page with an Older link until FR-MOMENT-06. Each entry shows its body, images, and creation date; no titles. The body is plain text up to 2,000 characters with line breaks kept. A moment has a body, images, or both |
| FR-MOMENT-02 | 0–9 images per entry | v1 | One image shows at its own aspect ratio; four show as a 2×2 grid; any other count shows as a three-column grid of square crops. Tapping an image opens an enlarged view with previous and next. A deleted image is left out |
| FR-MOMENT-05 | Fast publishing from a phone | v1.5 | 5 interactions or fewer from the open admin to a posted moment with one photo, taken with the camera or picked from the library. Below 768px the overview opens with the moment composer, and on touch devices a camera button opens the camera directly |
| FR-MOMENT-08 | Reserved like and comment slots | v1 | Each entry shows disabled like and comment controls in a fixed footer slot. FR-SOCIAL-01 and a future reaction table fill them; the moment itself stores no counts. See ADR-0036 |

## Accounts and interaction (FR-AUTH / FR-SOCIAL)

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-AUTH-01 | Email login, 6-digit code | v1 | Primary method, see 6.1. v1 serves pre-provisioned owner addresses only; unknown addresses receive the same response. Opened to visitors in v2.5; see ADR-0017 |
| FR-AUTH-04 | Owner account | v1 | `role = OWNER`, sole admin access |
| FR-AUTH-05 | Session persistence and logout | v1 | 30-day database-backed session; required by FR-ADMIN-01 |
| FR-SOCIAL-08 | Anonymous visitors read all public content | v1 | Login gates writing, never reading |

## Admin (FR-ADMIN)

Every screen is accepted on a desktop browser since v1 and on a phone since v1.5 (#50). Layouts stay fluid down to 375px.

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-ADMIN-01 | Login and authorisation | v1 | Non-owner requests to `/admin/*` return 404 |
| FR-ADMIN-02 | Post list grouped by state | v1 | Create, find, edit, and delete on a desktop browser. One-handed phone use: FR-ADMIN-31 |
| FR-ADMIN-03 | TipTap article editor with preview | v1 | Edit and preview on a desktop browser. On a phone, editing area and block controls remain usable above the on-screen keyboard: FR-ADMIN-09 and FR-ADMIN-32. Preview shows the saved version in the public article layout, with the table of contents and without the site header and footer, inside the admin. An Edit and Preview toggle sits at the same place on both views, centred in the editor header; focus mode is the rightmost header control. A published post opens in Preview; a draft or a new post opens in Edit. The edit view holds the title and body only; post settings live in the publish dialog (FR-ADMIN-07). The toolbar offers headings, bold, link, lists, quote, code block, and image; a quote renders as an accent-barred panel in both the editor and the public page |
| FR-ADMIN-04 | Draft autosave | v1 | Every 10s and on blur. Saves the title and article content of an existing draft; a blank title is not autosaved. Settings save through the publish dialog, Ctrl or Cmd+S, or save on leave. A new post autosaves once it is created; a published post changes only through Update in the publish dialog. A save never overwrites a newer version. There is no Save button |
| FR-ADMIN-05 | Image upload: library, camera, paste | v1 | Insert an `image` node that references the stored `Media` record. Library and paste in v1; camera input in v1.5 (FR-ADMIN-32) |
| FR-ADMIN-06 | Upload limits, GPS removal, delivery conversion | v1 | JPEG, PNG, WebP up to 50 MB. GPS removed from the stored file; coordinates kept owner-only. AVIF or WebP at fixed widths on delivery. HEIC and HEIF are not accepted: the owner uploads Lightroom JPEG exports, and the iOS photo picker already converts HEIF to JPEG. Reopen when HEIC files reach the desktop upload. See ADR-0021 |
| FR-ADMIN-07 | Publish, unpublish, schedule | v1 | Publish and unpublish ship in v1. Scheduling is FR-ADMIN-33. A header button, Publish on a draft and Update on a published post, opens a publish dialog with cover, pin, category (FR-BLOG-18), language and translation (FR-BLOG-22), tags, slug, summary, and word count. Its primary action publishes the draft or updates the live post; a draft can also save its settings without publishing. Closing the dialog keeps unsaved choices; a save error reopens it. Later fields, such as privacy and location, join this dialog. Unpublish lives in the post list row menu (FR-ADMIN-20). See ADR-0035 |
| FR-ADMIN-08 | Media library management | v1 | Browse, copy link, delete |
| FR-ADMIN-09 | Mobile rich-text toolbar | v1.5 | One-tap heading, bold, link, list, image, and code-block controls, in one row directly above the on-screen keyboard. The row scrolls sideways and rests at the bottom of the screen without a keyboard. A code block starts as plain text; its own header sets the language. Touch devices only: with a mouse the toolbar stays at the top of the editor |
| FR-ADMIN-10 | Offline tolerance | v1.5 | Text typed in a post, a moment, or a life list entry (v2, ADR-0051) is also kept on the device. It survives a lost connection, a switch to another app, and a closed tab, and is saved after reconnect. When the server holds a newer version, the owner chooses which one to keep. The local copy is removed once it is saved. A moment, an entry, and a published post are not sent automatically, because that publishes them. See ADR-0045. Opening the admin offline is deferred (2.7) |
| FR-ADMIN-11 | Quick moment composer | v1 | `/admin/moments` holds a plain textarea and an image button; no title, no rich text, no draft. Post publishes at once. Images upload through `POST /api/media` while the owner types and can be removed before posting. The list below shows every moment with edit and delete; edit opens the same composer at `/admin/moments/[id]`. Delete asks once. Deleting an image used by a moment warns as for posts (ADR-0025). See ADR-0036 |
| FR-ADMIN-15 | Installable as a PWA | v1.5 | Add to home screen, with the icon from FR-HOME-10. The entry opens `/login`, which sends a signed-in owner on to the admin, because `/admin` answers 404 without a session. No other page offers it. No offline mode |
| FR-ADMIN-16 | Admin overview desk | v1 | `/admin` shows draft and published counts, the most recently updated drafts to resume, recent posts, and New post and Media actions |
| FR-ADMIN-17 | Command palette | v1 | Ctrl or Cmd+K opens a search over admin pages, actions, and post titles; Enter navigates |
| FR-ADMIN-18 | Editor keyboard save and save on leave | v1 | Ctrl or Cmd+S saves a draft and opens the publish dialog on a published post. An in-app link or command palette entry that leaves a draft with unsaved changes, including Back and Preview, saves first and stays on the page if the save fails. A published post asks in an in-app dialog: keep editing, leave without saving, or save and leave, which updates the live post. Closing or reloading the tab uses the browser's own prompt; browser back and forward are not intercepted |
| FR-ADMIN-19 | Action feedback | v1 | Save, create, publish, unpublish, delete, and copy outcomes show a transient toast, including after a redirect. Messages are short phrases in common words; an icon or a highlighted field carries what text would repeat, and each error shows once |
| FR-ADMIN-20 | Post list search and live link | v1 | The post list filters by title or slug as the owner types; a published post links to its public page. Rows show title, summary, and last update; the row opens a draft in Edit and a published post in Preview; icon actions preview the post and open its public page. A row menu (⋯) holds Unpublish for a published post |
| FR-ADMIN-21 | Media grid | v1 | The library shows a thumbnail grid; opening an item shows its details, copy link, and delete |
| FR-ADMIN-22 | Styled system pages | v1 | Not-found, error, and loading states use the site tokens. A non-owner `/admin` request gets the same not-found page as any unknown URL |
| FR-ADMIN-23 | Writing comfort | v1 | New post opens a stored blank draft, so autosave starts at once (ADR-0030). The editor body uses the public article typography and shows a placeholder when empty. The title field wraps. The editor header shows save state; word count and reading time show in the publish dialog. Ctrl or Cmd+. toggles a focus mode that hides the admin navigation; a screen narrower than 640px has no focus mode |
| FR-ADMIN-24 | Link text and address | v1 | The Link control, Ctrl or Cmd+K, opens a text and address pair at the cursor, written as `[text](address)`, with or without a selection. Editing a link changes both. Pasting a bare address inserts it as a link and opens the pair with the text empty. Empty text keeps the address as the text. A bare domain gains `https://`. Typing `[text](address)` converts to a link |
| FR-ADMIN-25 | Editor task list | v1 | A toolbar control toggles a task list; typing `[ ] ` or `[x] ` starts one. Items toggle in the editor; the public post shows their state read-only. No nested task lists. Schema v2 (`article-content-schema.md`) |
| FR-ADMIN-26 | Immersive editor background | v1 | A background image covers the viewport behind the edit view at one of five visibility tiers: Off, 25%, 50%, 75%, 100%. A post opens with the default from FR-ADMIN-27 unless it has its own choice. The editor control picks a library image or uploads one, sets the tier, or removes the image for this post only; it shows whether the post uses the default and resets the post to it. With a background active, the admin header, editor header row, editor card, and toolbar render as frosted glass; text keeps WCAG AA contrast at every tier. Without `backdrop-filter` support or with reduced transparency, panels render solid. Choices render on first paint and are shared across devices; they never change a post's `updatedAt`. The preview and other admin pages are unchanged. A deleted image returns the editor to the plain canvas. See ADR-0031 and ADR-0032 |
| FR-ADMIN-27 | Admin settings | v1 | `/admin/settings`, linked from the admin navigation and the command palette, holds owner defaults. Its Editor section sets the default editor background image and visibility tier used by every post without its own choice (FR-ADMIN-26). Later appearance options join this section |
| FR-ADMIN-28 | Post cover selection | v1 | The publish dialog (FR-ADMIN-07) shows the cover (FR-BLOG-14) and sets, replaces, or removes it from the library or a new upload. The cover is a post field and saves with the post. Post list rows (FR-ADMIN-20) show it as a small thumbnail when set |
| FR-ADMIN-29 | Pin posts | v1 | The publish dialog (FR-ADMIN-07) has a Pinned switch that saves with the post (FR-BLOG-17). Pinning a fourth post is refused with a field error that names the limit. Post list rows (FR-ADMIN-20) show a pin icon on pinned posts |
| FR-ADMIN-30 | Category list | v1 | The Categories section of `/admin/settings` (FR-ADMIN-27) adds, renames, and deletes post categories (FR-BLOG-18). Names are unique, ignoring case, and at most 20 characters. A category used by a non-deleted post cannot be deleted; the error names how many posts use it |
| FR-ADMIN-31 | Admin on a phone | v1.5 | Navigation, post list, media library, Moments, settings, and the publish dialog work one-handed at 375px, without horizontal page scroll and with 44×44px touch targets. Below 768px the navigation is a tab bar at the bottom, hidden while a post is edited or previewed, and `View on site` moves to the row menu. Completes FR-ADMIN-02 |
| FR-ADMIN-32 | Write a whole post on a phone | v1.5 | The owner opens a blank draft, writes a long post, adds images from the library or the camera, and publishes, without a desktop. On a touch device the editor header stays at the top while the keyboard is closed, so Publish is always in reach. The line being typed stays visible above the on-screen keyboard. Editing a published post works the same way. Verified on a real iPhone (Safari) and a real Android phone (Chrome). Completes FR-ADMIN-03 and FR-ADMIN-05 |

## Two sites (FR-SITE)

The professional page and the personal site are independent. See 3.2 and ADR-0044. FR-SITE-04 and FR-SITE-05 are open in `PRD.md` section 4.8.

| ID | Requirement | Version | Acceptance |
|---|---|---|---|
| FR-SITE-01 | Homepage has its own privacy notice | v1.5 | The homepage privacy link opens a notice that belongs to the professional page and does not lead to the personal site |
| FR-SITE-02 | Personal site shows no owner identity | v1.5 | No personal page contains the owner's name, email, or professional profile links in its text, title, or metadata, and none links to the homepage. This covers the header, the footer, the privacy notice, and the error and not-found pages. The site shows its own name, set in one place. Links between personal pages are relative |
| FR-SITE-03 | Personal site is not indexed | v1.5 | Every personal page and every image under `/media` tells search engines not to index it, until FR-SITE-04 ships. A new page is not indexed unless it opts in. The professional page and its privacy notice stay indexable |
