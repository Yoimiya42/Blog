# Release Roadmap

> v4.4 · 2026-12-27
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

## v1 — Shipped

Validation closed 2026-12-22 (#19). Milestones, scope, and release gates: [engineering/v1-roadmap.md](engineering/v1-roadmap.md). Follow-ups that v1.5 takes over are listed below.

### Settled scope moves from v1

Closed-milestone notes live in their Issues and in Git history. These moves still bind:

- Admin phone acceptance moves to v1.5 (#50). v1 accepts the admin on a desktop browser; layouts stay fluid and uploads stay server-processed.
- Scheduled publishing moved to v1.5, then out of it on 2026-12-27 (PRD section 2.7).
- QQ Mail and 163 Mail delivery tests block v2.5, the release that opens login to visitors (ADR-0016, ADR-0017).
- HEIC input is not planned (#65): the iOS photo picker converts HEIF to JPEG.
- Pinned posts (#94) and the Moments feed and composer (#102) moved into v1 at the owner's request.
- #58 (Workers CPU) left the v1 release gates (#119, ADR-0042): it starts only on an exceeded-CPU outcome in production.
- The visual identity (#66, #68) moved from v1 M4 to v3, after v2.5, at the owner's request (#113): the direction is set once, against every content type.

## v1.5 — Two sites and the phone admin

**Outcome**: The personal site no longer identifies the owner, and the owner publishes from a phone without a desktop.

Scope: PRD section 2.2. Milestones run in order. Each is a GitHub Milestone with the same name, prefixed `v1.5`. Issues are created when their milestone starts.

| Milestone | Exit condition | Requirements and Issues |
|---|---|---|
| M1 — Two sites | The homepage has its own privacy notice; no personal page shows the owner's name or email, links to the homepage, or is indexable | FR-SITE-01, FR-SITE-02, FR-SITE-03, OQ-14 |
| M2 — Homepage sharing and leftovers | A shared homepage link shows a title, a description, and an image; the browser tab shows the temporary icon; every launch leftover below is closed or recorded | FR-HOME-12, FR-HOME-10, FR-ADMIN-15, #131 |
| M3 — Phone admin | On a real phone, the owner posts a moment with a photo in 5 interactions or fewer, and takes a long post from blank draft to published; text typed offline is not lost | FR-ADMIN-31, FR-MOMENT-05, FR-ADMIN-32, FR-ADMIN-09, FR-ADMIN-10, #50 |

### Slices (M1)

1. Professional page: its own privacy notice. `Writing` and the recent posts stay for now (FR-SITE-05).
2. Personal site: its own name in the header and footer, no owner identity, no link to the homepage, and no indexing.

### Launch leftovers (M2)

Each Cloudflare change needs the owner's approval first and is recorded in `runbooks/production-domain.md`.

- Done 2026-12-27: the production `workers.dev` route is off (#131), the minimum TLS version is 1.2 (#142), and the `imagetest1` test post is unpublished (#144).
- Enable HSTS with a one-month `max-age` after the certificate renews (#143): the live certificate must expire later than 2027-01-30. The wait does not block M3.

### Slices (M3)

1. Trial: a toolbar above the on-screen keyboard on a real iPhone and a real Android phone. It is the riskiest part, so it runs first.
2. Admin shell, lists, media, and settings at 375px.
3. Moments from a phone.
4. The post editor and the publish dialog on a phone.
5. Local copies of unsent text.
6. Owner check on real phones: the exit condition, and one post with an image published in under five minutes (PRD 1.2).

### Release gates

- Every milestone meets its exit condition.
- The admin passes keyboard, contrast, and touch-target checks at 375px and 768px (PRD 6.3).
- All required CI checks pass on `main`.
- Accepted compromises are recorded in `tech-debt.md`.

## After v1.5

Order only. Scope is defined in PRD section 2. Each release is planned when the previous one ships.

1. v2 — Owner life list, metadata fetch. OQ-11 is decided first.
2. v2.5 — Gallery, travel map, dark mode, visitor accounts, comments, visitor ratings, whispers, subscriptions.
3. v3 — Visual identity: approve a direction (#66, OQ-02) and apply it to every public page (#68). The owner writes the final homepage copy and supplies the site icon (#130). Traffic analytics is decided (OQ-13, #141).

Items outside every release: PRD section 2.7. The personal site moves to its own domain when the owner buys one (FR-SITE-04); the move may start between any two milestones.

Visitor accounts and every visitor-written feature ship in v2.5; see ADR-0017.

## History

Version 2.0 replaced the missed dated plan (target 2026-09-30) with ordered milestones. Version 3.0 moved live status and the Issue table to the GitHub Project. Version 4.0 moved the finished v1 plan to `engineering/v1-roadmap.md`. Earlier versions: `git log -- docs/ROADMAP.md`.
