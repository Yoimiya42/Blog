# 0051. Recover from a longer deploy

- **Status**: Accepted
- **Date**: 2026-12-28
- **Requirements**: FR-ADMIN-10, Issue #195
- **Extends**: ADR-0045, ADR-0050

## Context

Production mixed two versions for more than 30 seconds in one deploy. Three of 19 affected page loads used all four reloads of ADR-0050 and stayed broken. A life list entry typed across a deploy could be lost: saving needs a file that is gone, and only a reload repairs the page.

## Decision

- A page with missing files reloads up to nine times over 77 seconds. A new round starts only 120 seconds after the last reload.
- The entry form keeps a local copy under the rules of ADR-0045: every field, the viewings, the linked work, and the cover choice. A restored entry says so and can be discarded in one tap.
- A chosen cover file is not kept. The restored form asks for it again.

## Trade-offs

- **Gain**: A deploy costs neither a manual reload nor a typed entry.
- **Accept**: A file that is really missing causes nine reloads instead of four, then the page stays as it is.
- **Reversal**: Low; no server data changes.

## Rejected alternatives

- Endless reloads: a broken release would never settle.
