# Release Roadmap

> v5.0 · 2026-12-27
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

Validation closed 2026-12-22 (#19). Milestones, scope, and release gates: [engineering/v1-roadmap.md](engineering/v1-roadmap.md).

### Settled scope moves from v1

Closed-milestone notes live in their Issues and in Git history. These moves still bind:

- Admin phone acceptance moved to v1.5 and closed with it (#50). Layouts stay fluid and uploads stay server-processed.
- Scheduled publishing moved to v1.5, then out of it on 2026-12-27 (PRD section 2.7).
- QQ Mail and 163 Mail delivery tests block v2.5, the release that opens login to visitors (ADR-0016, ADR-0017).
- HEIC input is not planned (#65): the iOS photo picker converts HEIF to JPEG.
- Pinned posts (#94) and the Moments feed and composer (#102) moved into v1 at the owner's request.
- #58 (Workers CPU) left the v1 release gates (#119, ADR-0042): it starts only on an exceeded-CPU outcome in production.
- The visual identity (#66, #68) moved from v1 M4 to v3, after v2.5, at the owner's request (#113): the direction is set once, against every content type.

## v1.5 — Shipped

Accepted by the owner on 2026-12-27 (#50). Milestones, scope, and release gates: [engineering/v1.5-roadmap.md](engineering/v1.5-roadmap.md).

Still open:

- HSTS (#143) waits for the certificate to renew: the live certificate must expire later than 2027-01-30. It blocks no later release.
- The record does not confirm the phone admin on an Android phone. A problem found there becomes a bug Issue.

## After v1.5

Order only. Scope is defined in PRD section 2. Each release is planned when the previous one ships.

1. v2 — Owner life list, metadata fetch. OQ-11 is decided first.
2. v2.5 — Gallery, travel map, dark mode, visitor accounts, comments, visitor ratings, whispers, subscriptions.
3. v3 — Visual identity: approve a direction (#66, OQ-02) and apply it to every public page (#68). The owner writes the final homepage copy and supplies the site icon (#130). Traffic analytics is decided (OQ-13, #141).

Items outside every release: PRD section 2.7. The personal site moves to its own domain when the owner buys one (FR-SITE-04); the move may start between any two milestones.

Visitor accounts and every visitor-written feature ship in v2.5; see ADR-0017.

## History

Version 2.0 replaced the missed dated plan (target 2026-09-30) with ordered milestones. Version 3.0 moved live status and the Issue table to the GitHub Project. Version 4.0 moved the finished v1 plan to `engineering/v1-roadmap.md`. Version 5.0 moved the finished v1.5 plan to `engineering/v1.5-roadmap.md`. Earlier versions: `git log -- docs/ROADMAP.md`.
