# Release Roadmap

> v3.2 · 2026-12-21
> Product scope: [PRD.md](PRD.md). Live status, Issue order, and dependencies: [Personal Site Delivery](https://github.com/users/Yoimiya42/projects/1).

## Planning rules

- Milestones carry no calendar dates. Order and exit conditions control delivery.
- Each milestone ends with one usable outcome on production.
- One feature branch is worked on at a time. Merge it before starting the next Issue, unless it is blocked.
- A blocked branch may be parked. Work then moves to an Issue whose dependencies are all met. Record each parked branch and its blocker in the scope notes.
- Only the current milestone is planned in detail. Later milestones are re-checked when they start.
- A missed hard constraint removes scope through a PRD change. It never weakens acceptance criteria.
- Within a milestone, the Issue that tests the riskiest constraint runs first.
- A feature is cut into slices that each reach production. A decision Issue fixes only what is hard to reverse.
- Each pull request verifies its own change against the per-change gates in the PR template. The release audit confirms; it is not the first check.

## v1 — Initial Launch

**Outcome**: Ship a credible public identity, a readable technical blog, and an owner publishing workflow on a custom domain reachable from mainland China.

### Success conditions

- A recruiter or professor can identify the owner, background, work, and contact path within 30 seconds.
- A public visitor can browse posts and tags without an account.
- The owner can sign in, write, upload an image, preview, and publish on a desktop browser in under five minutes.
- The production site passes the UK, performance, security, privacy, and accessibility release gates. Mainland China results are recorded (ADR-0020).

### Committed scope

- Homepage identity, education, experience, projects, skills, contact links, recent posts, and hidden entrance.
- Blog list, post detail, tags, pagination, code highlighting, table of contents, responsive images, drafts, and protected previews.
- Owner-only email OTP authentication.
- Post management, TipTap editing, autosave, publishing, media upload, and media library.
- Moments feed and composer (#102), added at the owner's request.
- Custom-domain application delivery on Cloudflare Workers and image delivery through the approved pipeline.
- GitHub Actions, local quality gates, versioned database migrations, and release validation.

### Non-goals

- The visual identity: v3, after v2.5 (#66, #68).
- Moments light Markdown, place and mood, and infinite scroll; life list, gallery, comments, visitor accounts, ratings, whispers, and subscriptions.
- GitHub or Google login.
- Search, RSS, math, post series, offline editing, PWA installation, dark mode, and i18n.
- Traffic analytics.
- ICP filing, mainland hosting, or a native application.

## Milestones

Milestones run in order. Each is a GitHub Milestone with the same name, prefixed `v1`.

| Milestone | Exit condition | Issues |
|---|---|---|
| M0 — Close in-flight work | Owner authentication is merged with `/admin` protected; no other branch is in flight; the Post field contract is recorded | #45, #8 |
| M1 — Identity live | The real homepage is live on `fangmingluan.com`; `www` redirects; a login code reaches the owner mailbox with SPF, DKIM, and DMARC passing; a mainland tester loads the homepage | #11, #18 |
| M2 — Text blog | The owner writes and publishes a post with code blocks on a desktop browser; visitors read it on the public blog | #38, #12, #13, #15, #10, #16 |
| M3 — Media | The owner publishes a post with a phone-taken photo uploaded from a desktop browser; the image loads from the project domain with no GPS in the served file; a mainland load result is recorded | #4, #62, #14, #63, #64 |
| M4 — Covers and Moments | Post covers, list views, pinned posts, and the Moments feed are live on production | #94, #102 |
| M5 — Release gates | Every release gate below passes | #67, #17, #19 |

### Scope notes

- **M4**: #94 adds post covers, list views, and pinned posts. #102 adds Moments in the blog shell.
- **M5**: #67 moves the performance budgets into CI. #17 audits the current public pages; the v3 visual release repeats the appearance checks. Per-change checks live in the PR template.

### Settled scope moves

Closed-milestone notes live in their Issues and in Git history. These moves still bind:

- Admin phone acceptance moves to v1.5 (#50). v1 accepts the admin on a desktop browser; layouts stay fluid and uploads stay server-processed.
- Scheduled publishing moves to v1.5.
- QQ Mail and 163 Mail delivery tests block v2.5, the release that opens login to visitors (ADR-0016, ADR-0017).
- HEIC input is not planned (#65): the iOS photo picker converts HEIF to JPEG.
- Pinned posts (#94) and the Moments feed and composer (#102) moved into v1 at the owner's request.
- #58 (Workers CPU) left the v1 release gates (#119, ADR-0042): it starts only on an exceeded-CPU outcome in production.
- The visual identity (#66, #68) moved from v1 M4 to v3, after v2.5, at the owner's request (#113): the direction is set once, against every content type.

## Release gates

v1 ships only when:

- Every Milestone Issue is `Done`, or removed through an explicit PRD version change.
- An accepted ADR confirms production hosting and image processing before launch.
- All required CI checks pass on `main`.
- The owner publishing flow completes on supported desktop browsers in under five minutes.
- The production application and image domains pass UK tests. Mainland China results are recorded, not required to pass (ADR-0020, TD-003).
- No first paint or primary action depends on a blocked third-party resource.
- Known accepted compromises are recorded in `tech-debt.md`.

## After v1

Order only. Scope is defined in PRD section 2. Each release is planned when the previous one ships.

1. v1.5 — Owner publishing: phone-optimised admin (#50), scheduled publishing, the rest of Moments, RSS, math, offline tolerance, PWA, editable homepage.
2. v2 — Owner life list, metadata fetch.
3. v2.5 — Gallery, travel map, dark mode, visitor accounts, comments, visitor ratings, whispers, subscriptions.
4. v3 — Visual identity: approve a direction (#66, OQ-02) and apply it to every public page (#68).

Visitor accounts and every visitor-written feature ship in v2.5; see ADR-0017.

## History

Version 2.0 replaced the missed dated plan (target 2026-09-30) with ordered milestones. Version 3.0 moved live status and the Issue table to the GitHub Project. Earlier versions: `git log -- docs/ROADMAP.md`.
