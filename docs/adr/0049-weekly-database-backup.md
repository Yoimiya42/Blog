# 0049. Weekly database backup

- **Status**: Accepted
- **Date**: 2026-12-28
- **Requirements**: PRD 6.5, PRD 6.7

## Context

On Workers Free, D1 Time Travel reaches back 7 days, and only inside the same database. Life list entries are typed by hand and cannot be fetched again. The repository is public, so its Actions artifacts and logs are no place for private data.

## Decision

**Export**

- A second cron trigger, `47 3 * * 1`, runs the export in the production Worker. It is separate from the daily purge (ADR-0043), so one failure does not stop the other.
- It reads every table in one batch and writes one object, `d1/<date>.jsonl`, to a private R2 bucket, `blog-backup-production`. The bucket has no public address and is bound to production only.
- The first line holds the date, the last applied migration, and the row count of each table. Every other line is one row as JSON.
- `session`, `verification`, and `rate_limit` are left out. A test fails when a table is neither exported nor listed as left out.
- An R2 lifecycle rule deletes exports after 90 days. The personal privacy notice states this period, because likes and accounts are in the export.

**Noticing a failure**

- The admin home shows the date of the newest export and a warning when it is older than 8 days. This also catches a trigger that never ran.

**Restore**

- Apply the repository's migrations up to the one named in the export to an empty database. A script then inserts the rows with bound parameters, in one batch with deferred foreign keys, and compares the row counts.
- The first rehearsal uses a temporary database, deleted afterwards. Production data never enters `blog-preview`.

Media files are not part of the backup.

## Evidence

2026-12-28, two in-memory D1 databases with the project's migrations and 300 posts, one of them 224 KB:

- Every restored table was identical, including Chinese text, quotes, line breaks, and emoji.
- Restoring without deferred foreign keys failed, because a post can reference a later one.
- D1 refused an SQL statement with a 120 KB text value; its [limit](https://developers.cloudflare.com/d1/platform/limits/) is 100 KB. Bound values may reach 2 MB.
- Turning 1.5 MB of rows into text took 3 ms on the owner's computer. Production is 233 KB. A cron run on Workers Free has 10 ms of CPU.

Not tested: a run on Workers, and a restore into a remote database. #178 covers both.

## Trade-offs

- **Gain**: No new secret and no cost: 13 exports are far below the 10 GB free tier.
- **Accept**: The backup is in the same Cloudflare account. The runbook shows how to download a copy, which covers the loss of the account. Up to a week of changes can be lost once Time Travel no longer reaches them.
- **Reversal**: Low — remove the trigger, the binding, and the bucket.

## Rejected alternatives

- `wrangler d1 export` from GitHub Actions: needs a Cloudflare token in GitHub, blocks the database while it runs, and GitHub stops schedules in a public repository after 60 days without activity.
- An SQL file: a post above 100 KB could not be restored.
- Cloudflare Workflows with the D1 export API: needs an API token and has the same SQL limit.
