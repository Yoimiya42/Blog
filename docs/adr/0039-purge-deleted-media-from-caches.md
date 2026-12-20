# 0039. Purge deleted media from caches

- **Status**: Accepted
- **Date**: 2026-12-20
- **Requirements**: FR-ADMIN-08
- **Supersedes**: 0025, cache handling only

## Context

ADR-0025 left cached variants of deleted media to expire (TD-006). Workers Cache (`cache.enabled`) serves `/media` hits without running the Worker for a year, and Cloudflare Images keeps transformed results in its own cache. Zone purges do not reach Workers Cache.

## Decision

- `serveMedia` tags each variant with `Cache-Tag: media:<file>`. Cloudflare strips the header before the client.
- Deletion runs: R2 delete, `cache.purge({ tags })` from `cloudflare:workers`, then the row mark. A failed purge throws and leaves the row live; the same delete retries (ADR-0033).
- On a cache miss, `serveMedia` checks the original with `MEDIA.head` before transforming, so a cached Images result cannot revive a deleted item. Error responses carry `no-store`.
- Browser lifetime stays one year, `immutable`. A browser that holds a variant already holds the image.

## Trade-offs

- **Gain**: A deleted image stops loading at its URL for new visitors within the purge propagation time. No new secret or API token.
- **Accept**: One R2 Class B read per cache miss. Purges share the Free-tier purge rate limit. Browsers that cached a variant keep it.
- **Reversal**: Low — drop the tag, purge call, and head check.

## Rejected alternatives

- Zone purge API with a token: does not reach Workers Cache and adds a secret.
- Shorter browser lifetime: costs every visitor revalidations to protect bytes already delivered.
