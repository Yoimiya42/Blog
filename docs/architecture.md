# Architecture and Engineering Standards

> v0.30 · 2026-12-21
> Requirements: `PRD.md`. Decisions: `adr/`. History: `git log -- docs/architecture.md`.

---

## 1. Extensibility

Build seams only where change is already identified. Speculative abstraction costs more than none: it spreads every change across files and is usually never used.

| Likely to change — build a seam | Unlikely to change — write it directly |
|---|---|
| Content types beyond film, book, game, place | User and session models |
| Interaction types (like, bookmark, vote) | Media storage and reference model |
| External metadata providers | Routing and page organisation |
| Article node types and renderers | Tag system |
| Image host, mail provider, database host | |
| Login methods | |
| Side effects after publishing | |

Principles:

- **Rule of three.** Abstract on the third occurrence, not the second.
- **YAGNI.** No speculative features. Do reserve columns; adding one is far cheaper than restructuring a table.
- **Dependency inversion.** Business code depends on interfaces, not concrete services.
- **Configuration over hardcoding.**
- **Single export.** Each feature module exposes only its `index.ts`.

---

## 2. Layering

```
Route / page layer (app/)     Assembly only: fetch, pass to components, navigate
        |  may call
Service layer                 Business rules, authorisation, transactions, events
        |  may call
Repository layer              The only code that touches the database
        |
        Cloudflare D1 binding
```

Enforced by the ESLint rule `architecture/import-boundaries` in `scripts/eslint/`:

1. `app/` MUST NOT import the database client.
2. Only `*.repository.ts` may import database access. The Worker entry is the exception: it runs the retention purge (ADR-0043).
3. Cross-module imports MUST target the other module's `index.ts`.

The rule resolves each target, so it covers static, dynamic, type, and relative imports and re-exports in `src/` and `worker/`. `tests/unit/import-boundaries.test.ts` runs it through the project configuration.

Rule 3 is the foundation: while the exported signature holds, internals can be restructured freely.

### Directory layout

```
src/
  app/                        # Next.js routes, assembly only
    favicon.ico icon.png apple-icon.png # Site icon on every page; replace the files, no code (FR-HOME-10)
    (en)/                     # English root layout: every page outside /life (ADR-0047)
      (site)/                 # Public group
        page.tsx
        privacy/page.tsx      # Homepage privacy notice (FR-SITE-01)
        (blog)/               # Blog shell: index, post, tag archive
          blog/page.tsx       #   ?page=N, 10 per page
          blog/[slug]/page.tsx #  Draft at this URL is the owner-only preview
          blog/tags/[slug]/page.tsx
          blog/privacy/page.tsx # Personal site privacy notice; `privacy` is a reserved slug
          moments/page.tsx    #   Blog shell until OQ-02 (ADR-0036)
        gallery/page.tsx      # Planned for v2.5
      (admin)/admin/          # Admin group, separate layout
      login/
    (zh)/                     # Chinese root layout: /life only (ADR-0047)
      life/layout.tsx         #   Page and card slot; CardHost lets them know of each other
      life/_category/pages.tsx #  The three pages every category shares
      life/<category>/page.tsx #  ?page=N, 60 per page
      life/<category>/[id]/page.tsx # Entry opened directly: page 1 with the card open
      life/@card/(.)<category>/[id]/page.tsx # The same address opened from a page
      life/lists/[id]/page.tsx #  One collection with all its works (FR-LIFE-13)
      life/years/[year]/page.tsx # Everything finished in one year, by day
    api/
  features/                   # Self-contained business modules
    post/
      components/
      content/                 # * Article schema and runtime-specific registries
      server/
        post.actions.ts       #   Server Actions: owner guard, then service (ADR-0018)
        post.service.ts       #   Business logic
        public-post.service.ts #  Anonymous read path; published posts only
        post.repository.ts    #   Only database consumer
      schema.ts               #   zod schemas and inferred types
      index.ts                #   Sole public export
    moment/  item/  auth/  media/  tag/  category/
    home/                     # Professional homepage content and sections
    backup/                   # Weekly database export and its status line (ADR-0049)
    photo/  comment/          # Planned for v2.5
  components/
    ui/                       # Shared controls, admin and public (ADR-0034)
    layout/
  lib/
    db/
      client.ts               #   D1 binding access behind the repository boundary
      types.ts                #   Shared database value and row types
      retention.ts            #   Daily purge, called by the Worker entry (ADR-0043)
    storage/                  # * Storage adapter
    mail/                     # * Mail adapter
    metadata/                 # * Metadata adapters
    events.ts                 # * Event bus; planned, see 3.5
    auth.ts                   # Better Auth server configuration
    env.ts                    #   Validates NODE_ENV only; bindings come from cloudflare:workers
    local-copy.ts             #   Unsent admin text kept in the browser (ADR-0045)
    use-local-copy.ts         #   The same for a whole form: restore, choose, or discard
    use-early-input.ts        #   For fields that are visible before React takes over
  config/
    content-types.ts          # * Content type registry
    site.ts
    navigation.ts
  styles/
migrations/                   # Versioned handwritten SQLite SQL
docs/
  PRD.md  shipped-requirements.md  data-model.md
  architecture.md  ROADMAP.md  tech-debt.md  adr/
tests/
  unit/  e2e/
```

The six `*` entries are the project's only extension points. Entries marked planned do not exist yet.

### Public presentation boundary

- Content and business modules remain independent of the public visual system.
- Formal and personal pages use separate layout shells, token values, and style entry points. The token vocabulary and scales are shared in `globals.css`; see ADR-0029.
- Content components expose semantic structure and contain no opening-sequence or ambient-motion logic.
- Layout shells own page transitions and decorative motion. Effects cannot own navigation, data loading, or content visibility.
- The formal shell stays restrained and has no background animation. The personal shell may add expressive colour and richer motion later.
- Motion is progressive enhancement, respects `prefers-reduced-motion`, and never delays readable content.
- Do not select a motion dependency until the personal visual direction is approved. Host routing is decided when the personal site gets its own domain (ADR-0044).
- Personal routes and shells take their name from `src/config/site.ts` and never import `@/features/home`, which names the owner. Both root layouts block indexing for every page; the homepage and its privacy notice opt in. `tests/unit/site-separation.test.ts` enforces both.
- There are two root layouts, `(en)` and `(zh)`, because a root layout sets the document language. No layout sits above them. A link between them loads the whole page. `tests/unit/page-language.test.ts` enforces the split.
- Share metadata belongs to `src/app/(en)/(site)/page.tsx` only. A layout or an `opengraph-image` file would pass it on to personal pages. The image is `public/share/home.png`, rendered from the homepage content by `npm run share-image`.

This boundary allows visual redesigns to remain inside layouts, public components, styles, and motion adapters. It does not promise zero presentation-layer changes.

### Technology baseline

- Next.js 16 App Router and strict TypeScript form the application runtime.
- Tailwind CSS v4 is the styling base. shadcn/ui and Radix build the admin and public interactive controls (ADR-0034). Public content layout and typography stay in custom CSS.
  - Admin UI MUST use the components in `src/components/ui` and icon-first controls. Packages and rules: ADR-0026.
- Cloudflare D1 is the relational source of truth. Handwritten SQLite migrations and typed prepared statements own data access. See ADR-0009 and ADR-0012.
- Better Auth provides owner sessions and six-digit email codes. See ADR-0004.
- Cloudflare R2 stores media behind the project domain.
- Versioned TipTap JSON in D1 `TEXT` is the only authoritative article body. The server validates it and maps allowlisted nodes to React components. See ADR-0010 and `article-content-schema.md`.
- Cloudflare Workers is the production target, built with vinext; OpenNext is a fallback only for a documented blocker. Worker Previews are the only preview target.
- Code highlighting runs on the server through Shiki's JavaScript regex engine; Workers rejects the WebAssembly engine. The admin editor also highlights in the browser with the same theme and grammars, loaded per language (ADR-0027). Production stays on Workers Free after the public blog ships although measured requests exceed the free CPU limit; an exceeded-CPU outcome or public promotion triggers Workers Paid or cached public HTML. See ADR-0011 and ADR-0019.
- Images: the Worker entry accepts owner uploads at `POST /api/media`, strips GPS in place, and stores GPS-clean originals in R2; Cloudflare Images resizes on delivery at `/media`. See ADR-0021, ADR-0022, ADR-0023, and ADR-0024. `/admin/media` lists, copies, and deletes media; deletion scans post content and moments for references (ADR-0025, ADR-0036), removes the R2 object, purges the item's `Cache-Tag` from Workers Cache, then marks the row (ADR-0033, ADR-0039). Article images list every allowed width up to the one that covers the original in `srcset`; the enlarged view uses that covering width.

---

## 3. Extension points

### 3.1 Content type registry — `config/content-types.ts`

Adding a type (podcast, exhibition, album) must not duplicate the film module.

```ts
export const contentTypes = {
  FILM: { adminLabel: "Film", label: "电影", category: "movies" }, // /life/movies
  BOOK: { adminLabel: "Book", label: "书", category: "books" },
  // SERIES, DOCUMENTARY, ANIME, GAME, SONG, CLASSICAL
} as const satisfies Record<string, { adminLabel: string; label: string; category: string }>;
```

The file holds the names and the category of each type. `lib/metadata/classical/` turns a track name into the programme of its work from a hand-written vocabulary. `lib/metadata/search.ts` chooses the source, because the owner searches before the type is known. `lifeCategories` in the same file holds the Chinese label and status names of each category.

`layout` names its display: tickets, a reading axis, the love matrix, or strings with rows of songs. `collectionLayout` does the same for one collection: a poster, a book shelf, or a record. Each display has its own folder in `components/public/` and its own stylesheet, which overrides tokens on the shell. A new category needs an entry in `lifeCategories` and three route files that pass its name to `life/_category/pages.tsx`: the list, the entry, and the entry in the `@card` slot. A dynamic `[category]` is not possible: the card slot would take over `/life/lists/<id>`. The list goes inside `KeepBehindCard` with every query value that chose it; without that, a card opened over a filtered list shows the unfiltered one behind it. `parseListQuery` and `toListParams` in `src/features/item/list-query.ts` own those values: status, year, tag, order, and page.

List pages, entry cards, and admin forms render from this config (ADR-0048). A new content type needs:

- an entry in `contentTypes`;
- its facts in `FACTS_BY_TYPE` (`src/features/item/facts.ts`) and its icon in `TYPE_ICONS` (`item-form.tsx`). The compiler reports both when they are missing;
- its search source, which the compiler does not report: `kindOf` in `item-form.tsx` falls back to the film search. A new kind of search also changes `WorkKind` and `searchWorks` in `lib/metadata/search.ts` and the choices in `work-finder.tsx`.

No migration is needed: `item.type` has no database check.

### 3.2 Article content — `features/post/content`

One shared schema defines persisted node names and attributes. A client-only registry maps those names to TipTap extensions. A server-safe registry maps them to React renderers. No module imports both registries, so public rendering cannot include the editor runtime.

Adding a persisted node requires a PRD version, a content schema version, deterministic migration coverage, and both runtime mappings. HTML and Markdown are one-way derived outputs and MUST NOT be written back as article source.

### 3.3 Adapters — `lib/storage`, `lib/mail`, `lib/metadata`

```ts
// lib/storage/types.ts
export interface StorageAdapter {
  upload(input: { body: Uint8Array; key: string; contentType: string }): Promise<void>
  delete(key: string): Promise<void>
}

// lib/storage/r2.ts      -> createR2Storage(bucket): StorageAdapter
// lib/storage/index.ts   -> getMediaStorage() binds the environment's bucket
```

The storage adapter returns no URL: delivery derives public URLs and reads originals through the protected source domain (ADR-0022).

Swapping a provider changes one line in `index.ts`. Mail and metadata follow the same shape: one adapter per source, listed in ADR-0046.

`lib/metadata` has two entry points. `searchWorks` runs in the browser and only shows results. `lookUpWork` runs in the Worker, asks for one work by id, and is the only answer that is stored. Both read a record with the same function. The host list in `request.ts` grows with each source.

`downloadCover` runs after an entry is stored, so a failed cover never costs a save: the entry keeps its placeholder and the owner tries again from the form. The bytes go through the same checks as an upload. A cover the owner chose is uploaded with `X-Media-Kind: COVER` when the form is saved, not before.

### 3.4 Polymorphic interactions

The `reaction` table uses `target_type` + `target_id` and holds post likes (ADR-0037). Comments, planned for v2.5, use the same pattern (`data-model.md`). Making a type commentable is to be one enum value plus `features.comment: true`.

Cost: no foreign keys. Referential integrity is enforced in the application layer — deleting a post must delete its comments. See ADR-0002.

### 3.5 Event bus — `lib/events.ts`

**Not built.** Publishing has one side effect today, a cache refresh. The Server Action calls `revalidatePath` itself.

Publishing triggers a growing set of side effects. Hardcoding them into `publishPost()` means editing it for every addition.

```ts
await events.emit('post.published', { postId })

events.on('post.published', generateOgImage)
events.on('post.published', notifySubscribers)
events.on('post.published', revalidateSitemap)
```

Build it with the first side effect beyond a cache refresh. An in-memory bus reaches only the Worker isolate that handled the write, so it suits work that finishes within that request. Use a queue behind the same interface if reliable delivery is needed.

### 3.6 Database evolution

- Write versioned SQLite migrations by hand. Review and commit them, then apply them to D1 through Wrangler. Never modify production by hand.
- Format migrations with Prettier's pinned SQLite parser before applying them. Wrangler remains the authority for D1 execution.
- New columns are nullable or defaulted.
- Never drop or rename a column directly. Use expand–migrate–contract: add, backfill and switch reads, drop a release or two later.
- Application entity tables have `createdAt` and `updatedAt`. Their deletion is soft through `deletedAt`. Adapter, join, lookup, and ephemeral tables follow their owning contracts.
- Add indexes in response to real queries; indexes slow writes.
- JSON text is an escape hatch. Any field used for filtering, sorting, or aggregation MUST be a real column.
- Model many-to-many relations with explicit join tables. Do not depend on implicit ORM relations.
- Treat D1 as SQLite. Migration SQL and row mappings must make enum, boolean, timestamp, and JSON representations explicit.
- Use separate local, test, preview, and production D1 databases. Never bind a preview deployment to production data. Top-level Wrangler bindings are production; the `previews` block binds previews. See ADR-0015.
- Account for D1 storage, query, parameter, and write-concurrency limits. No connection pool is required.

### 3.7 Acceptance criteria

| Scenario | Target |
|---|---|
| Add a life-list content type | The edits listed in 3.1, optionally a provider; a new category also needs its three route files |
| Add an article node | Update the shared schema, both runtime registries, one migration, and focused tests |
| Make a content type commentable | One enum value plus one config line |
| Add a login method | One change in `lib/auth.ts` |
| Swap image host or mail provider | One change in the adapter's `index.ts` |
| Add a post-publish side effect | One event listener, once 3.5 is built |
| Add a static page | No existing file changes |
| Add a field to one content type | One migration, schema, and form change |

Any failing row is an architectural defect.

---

## 4. Engineering practices

**Requirements.** `PRD.md` holds numbered FRs with acceptance criteria, tiered by release; shipped rows move to `shipped-requirements.md`. Ideas are added there with a version tag before any code.

**Decisions.** This document plus `adr/`. Scope, length, and supersession rules: `adr/README.md`.

**Project management.** GitHub Issues and Projects; milestones map to releases. Fields, states, and granularity: `CONTRIBUTING.md`.

**Version control.** Lightweight GitHub Flow. Branch, commit, PR, and review rules: `CONTRIBUTING.md`.

**Testing.**
- Vitest for service-layer logic, utilities, zod schemas, authorisation. UI coverage is not a target.
- Playwright for critical-path smoke tests only: homepage loads, admin login, publish a post, view it, post a moment, add a life list entry, open a film card, type while a page loads, and the phone layout. Cap at 10. `npm run test:e2e` serves the built Worker with an empty local database and a throwaway owner; no mail is sent. The sign-in code is recovered from its stored hash.
- Database tests run against an isolated D1-compatible test database with a deterministic owner-safe seed path. `tests/helpers/d1.ts` starts an in-memory D1 from `tests/wrangler.test.jsonc` and replays every migration.
- v1 covers authorisation and validation only. v1.5 adds key business logic and E2E smoke. Coverage percentage is not a goal.

**CI/CD.**
- GitHub Actions runs `lint`, `typecheck`, `test`, `build` on every push and PR. Any failure blocks merge.
- Workers Builds deploys `main` to production with `wrangler deploy` and every other branch to a Worker Preview with `wrangler preview`. Procedures: `runbooks/`.
- Husky and lint-staged gate commits locally.

**Database operations.** Wrangler creates and applies committed SQL migrations to the selected D1 environment. A deterministic seed populates a new environment. Rehearse D1 Time Travel restore before launch; an untested backup is not a backup. A weekly cron exports the lasting tables to a private bucket; a new table is added to the export or to its list of exclusions (ADR-0049). Review query plans, row-read volume, and repeated query patterns after launch.

**Observability.** Workers Logs records an invocation log, with CPU and wall time, for every production and preview request; previews take their own `previews.observability` block. Query it through the Workers Observability API. Structured logs cover login, publish, upload, and delete. Error and availability providers require a separate decision and mainland reachability check. Traffic analytics are deferred beyond v1.

**Security.** After v1.5, audit against the OWASP Top 10 and commit the report to `docs/`. Enable Dependabot.

**Maintenance.** Record accepted compromises in `tech-debt.md` immediately: location, problem, impact, repayment trigger. There is no changelog, by owner decision on 2026-12-27: pull requests and milestones are the record. Process dependency PRs monthly. Review for duplication after each release.

---

## 5. Adoption sequence

**v1.** TypeScript strict · ESLint + Prettier + Husky · layered structure with import boundaries · migration discipline · zod validation · `lib/env.ts` · branch strategy, Conventional Commits, self-reviewed PRs · ADRs · GitHub Actions baseline · Workers preview · structured error capture · authorisation and validation unit tests · debt ledger

**v1.5.** Business-logic unit tests · Playwright smoke tests · GitHub Projects in active use · Dependabot · structured logging

**v2.** Broader coverage · performance budget with Lighthouse CI · OWASP report · staging environment · restore rehearsal

**Never.** Microservices · Kubernetes · self-hosted CI · monorepo · GraphQL · event sourcing · micro-frontends. These solve multi-team and large-scale problems and add only complexity here.
