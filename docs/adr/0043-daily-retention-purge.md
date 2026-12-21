# 0043. Daily retention purge

- **Status**: Accepted
- **Date**: 2026-12-21
- **Requirements**: PRD 6.5

## Context

`/privacy` must state how long data is kept. The `rate_limit` table keeps a row per key forever: Better Auth keys hold the raw client IP, like keys hold its SHA-256 hash. Expired `verification` and `session` rows also stay. Production held auth rate-limit rows from November on 2026-12-21.

## Decision

- A Workers cron trigger (`17 3 * * *`) runs `purgeExpiredRecords` in `src/lib/db/retention.ts` once a day.
- It deletes `rate_limit` rows whose `last_request` is over 24 hours old, and `verification` and `session` rows past `expires_at`.
- Every rate-limit window is at most one minute, so a deleted row is never needed again. `/privacy` therefore states "within two days" for rate-limit data and "within a day" for expired sign-in codes.
- The run logs `retention.purged` with row counts.

## Trade-offs

- **Gain**: Every period on `/privacy` is enforced in code; no IP-derived row outlives two days.
- **Accept**: One cron trigger of the five Workers Free allows; a failed run leaves rows until the next day.
- **Reversal**: Low — remove the trigger and the handler.

## Rejected alternatives

- Deleting stale rows on each request: adds a write to the hot path of sign-in and likes.
- Raw-IP keys replaced by hashes in Better Auth: needs a fork of its rate limiter; the purge bounds retention anyway.
