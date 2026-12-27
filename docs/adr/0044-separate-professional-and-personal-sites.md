# 0044. Separate professional and personal sites

- **Status**: Accepted
- **Date**: 2026-12-27
- **Requirements**: FR-SITE-01 to FR-SITE-04, OQ-01
- **Supersedes**: ADR-0007, the `life.fangmingluan.com` host only

## Context

The homepage, blog, and Moments share one host, one brand, and links both ways. The owner wants two independent sites. A shared or indexed URL cannot be withdrawn, so the boundary comes first.

## Decision

- `fangmingluan.com` is for the professional page only. Its one link to the personal site is the hidden entrance.
- The personal site holds every post, Moments, the life list, the gallery, and the admin. It moves to its own domain, not a subdomain.
- Until the move, personal pages keep their current paths, show no owner identity, do not link to the homepage, and are not indexed.
- One repository, Worker, database, and bucket serve both sites until the move.
- After the move, old personal addresses return not found, without a redirect.

## Trade-offs

- **Gain**: Each site can change and move alone.
- **Accept**: Technical posts leave the professional page. RSS, the sitemap, and personal share metadata wait for the domain.
- **Reversal**: Low before personal links are shared; High after.

## Rejected alternatives

- `life.fangmingluan.com`: stays on the professional domain.
- Two repositories now: doubles upkeep too early.
