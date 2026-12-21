# 0042. Workers plan change is reactive

- **Status**: Accepted
- **Date**: 2026-12-21
- **Requirements**: PRD 6.6
- **Supersedes**: ADR-0019's public-promotion trigger

## Context

ADR-0019 keeps production on Workers Free and triggers Workers Paid or cached public HTML on the first exceeded-CPU outcome or on public promotion. The promotion trigger made #58 a v1 release gate, although no request has yet failed. The owner will not pay before the free plan stops serving requests.

## Decision

- Only an exceeded-CPU outcome on a public route in production Workers Logs triggers #58. Public promotion does not.
- #58 leaves the v1 release gates; v1 launches on Workers Free.
- When the trigger fires, #58 chooses between Workers Paid and cached public HTML, as ADR-0019 requires.
- TD-002 and TD-005 stay open with the narrowed trigger.

## Trade-offs

- **Gain**: v1 closes with no running cost and no caching work.
- **Accept**: The first visitor to hit the limit sees error 1102 before the fix starts.
- **Reversal**: Low — move to Workers Paid in the dashboard.

## Rejected alternatives

- Workers Paid at launch: $5 per month with no observed failure.
- Cached public HTML before launch: purge and invalidation work for a problem that has not occurred.
