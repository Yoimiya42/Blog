# 0041. CI performance budgets on the built Worker

- **Status**: Accepted
- **Date**: 2026-12-20
- **Requirements**: PRD 6.2

## Context

PRD 6.2 sets first-load JavaScript under 200 KB gzipped and Lighthouse minimums. Until now only the release gate (#17, #19) would find a regression. Production runs the vinext Worker output, so `next build` size reports do not describe what visitors load.

## Decision

- The `check` job builds the Worker, serves it with `wrangler dev` on a local D1 seeded with `scripts/perf/seed.sql`, and measures `/`, `/blog`, and one post.
- `scripts/perf/first-load-js.mjs` sums gzipped JavaScript referenced by the HTML plus its static imports. Above the budget, `check` fails.
- `scripts/perf/lighthouse.mjs` reports performance and accessibility for mobile and desktop in the job summary. Low scores are warnings.
- `scripts/perf/budgets.json` is the only budget file.
- Dev dependencies: `lighthouse` and `chrome-launcher`, from npm. CI only; nothing reaches visitors, so mainland reachability does not apply. They use the runner's Chrome.

## Trade-offs

- **Gain**: A JavaScript regression fails the pull request that causes it.
- **Accept**: About two minutes more per run. Lighthouse on a local Worker misses network and edge latency; LCP in the UK and mainland stays a release-gate measurement (#19).
- **Reversal**: Low — delete the steps and scripts.

## Rejected alternatives

- Lighthouse CI server or a hosted service: an extra service for one owner.
- Failing on Lighthouse scores: runner noise would fail unrelated pull requests.
