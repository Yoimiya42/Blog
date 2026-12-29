# Release Roadmap

> v6.0 · 2026-12-29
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

## v2 — Life list

**Outcome**: Visitors see what the owner watches, reads, plays, and listens to, with a score and a line in the owner's words. The owner adds an entry from a phone in under a minute.

Scope: PRD section 2.3. Milestones run in order. Each is a GitHub Milestone with the same name, prefixed `v2`. Issues are created when their milestone starts.

| Milestone | Exit condition | Requirements and Issues |
|---|---|---|
| M1 — Preparation | The ADRs for sources, tables, and the address are accepted; a database export has been restored once | FR-LIFE-08 trial, PRD 6.7, OQ-16, #122 |
| M2 — Films and series | Ten real entries are public; the owner entered five of them on a phone, each in under a minute | FR-LIFE-01, 02, 04, 05, 06, 08, 14, 19; FR-ADMIN-12, FR-ADMIN-35; FR-SITE-06; OQ-15 |
| M3 — Books and collections | Books are public without a new table or a copied page; one film collection and one book collection are public | FR-LIFE-13, FR-ADMIN-34 |
| M4 — Games | The owner's games are public with their scores; a long-running game shows its own status and dates | FR-LIFE-15 |
| M5 — Music | One song playlist and one classical playlist are public; every classical track names its work | FR-LIFE-12, FR-LIFE-16 |
| M6 — Home and release | Every category is at most two clicks from any personal page; visitors see the numbers of the list | FR-LIFE-07, FR-LIFE-18 |
| M7 — Displays and release | Every public life list page has its own display; the release gates pass | FR-LIFE-08, PRD 2.3 |

### Slices (M1)

1. Source trial from a Worker (#175): cover downloads and a playlist page. It is the riskiest part, so it runs first. Its result is the sources ADR.
2. ADR: tables for entries, repeats, tags, and collections (#176). It waits for #175.
3. ADR: the address and language of the life list (#177).
4. Weekly database export and a rehearsed restore (#178).
5. Build tooling upgrade (#122). It waits for Node 22.19 or later on the owner's computer and does not block M2.

### Slices (M2)

1. Chinese pages and proven card addresses (#185). It is the riskiest part, so it runs first.
2. Add and edit an entry by hand (#186).
3. The public list and its cards (#187).
4. Search a source and fill the form (#188).
5. Covers in the site's own storage (#189).
6. Every viewing with its date and city (#190).
7. Filters and sorting (#191).
8. Links between the blog, Moments, and the life list (#192).
9. Ten real films, and the decision on public scores (#193). It waits for the first scheduled backup (#178).

### Slices (M3)

1. Books: search, entry, public list, and cards (#207). It tests the shared structure (ADR-0002), so it runs first.
2. Collection tables and editor (#208).
3. Public collections (#209).
4. Real books and collections (#210). It waits for the first scheduled backup (#178).

### Slices (M4)

1. Games: search, entry, public list, and cards (#214).
2. Long-running games and hours (#215).
3. The owner's games (#216). It waits for the first scheduled backup (#178).

### Slices (M5)

1. Songs: search, entry, public list, and cards (#218).
2. Playlists from pasted song links (#219).
3. Classical works (#220).
4. Two real playlists, and the decision on Apple covers (#221). It waits for the first scheduled backup (#178).

### Slices (M6)

1. The life list home (#226).
2. The numbers of the list (#227).

### Slices (M7)

1. Facts that the displays need: countries, cast, pages, length (#228). It runs first, so the owner enters real works once.
2. Films as ticket stubs (#231).
3. Books on a time axis, book collections on a shelf (#232).
4. Games by how much they are loved (#233).
5. The home on a shelf, and one year by day (#236).
6. A playlist as a record, classical works on strings (#234). The owner decided on 2026-12-29 that it stays silent, as ADR-0046 says.
7. A film or game collection as a poster (#235). The owner chose it over the roll call on 2026-12-28.

### Scope notes

- M7 was added on 2026-12-28: the owner moved the displays of the life list from v3 into v2, after its features.
- M6 started on 2026-12-28 while M5 waits for its owner check (#221).
- M5 started on 2026-12-28 while M4 waits for its owner check (#216).
- M4 started on 2026-12-28 while M3 waits for its owner check (#210).
- M3 started on 2026-12-28 while M2 waits for its owner check (#193) and the first scheduled backup (#178).
- Films and series run through every layer first, from search to the public page. Books then test the shared structure (ADR-0002) while a change is still cheap.
- Collections come before music, because a playlist is a collection of songs.
- Film stills (FR-LIFE-17) moved to v3 on 2026-12-29, at the owner's request.
- Collections hold works only. Collections of people, such as directors, are not planned.

### Release gates

- Every milestone meets its exit condition.
- The CI budgets cover the life list pages (ADR-0041).
- Seven days of production logs show no exceeded-CPU outcome on the life list; otherwise #58 starts.
- The terms of every source are read, and each source is credited where they require it.
- The personal site's privacy notice is current.
- New admin and public pages pass keyboard, contrast, and touch-target checks at every breakpoint (PRD 6.3).
- Accepted compromises are recorded in [tech-debt.md](tech-debt.md).

## After v2

Order only. Scope is defined in PRD section 2. Each release is planned when the previous one ships.

1. v2.5 — Gallery, travel map, dark mode, visitor accounts, comments, visitor ratings, whispers, subscriptions.
2. v3 — Visual identity: approve a direction (#66, OQ-02) and apply it to every public page outside the life list (#68). Films can show stills (FR-LIFE-17). The owner writes the final homepage copy and supplies the site icon (#130). Traffic analytics is decided (OQ-13, #141).

Items outside every release: PRD section 2.7. The personal site moves to its own domain when the owner buys one (FR-SITE-04); the move may start between any two milestones.

Visitor accounts and every visitor-written feature ship in v2.5; see ADR-0017.

## History

Version 2.0 replaced the missed dated plan (target 2026-09-30) with ordered milestones. Version 3.0 moved live status and the Issue table to the GitHub Project. Version 4.0 moved the finished v1 plan to `engineering/v1-roadmap.md`. Version 5.0 moved the finished v1.5 plan to `engineering/v1.5-roadmap.md`. Version 6.0 added the v2 plan. Earlier versions: `git log -- docs/ROADMAP.md`.
