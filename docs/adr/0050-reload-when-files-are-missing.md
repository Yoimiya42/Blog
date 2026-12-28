# 0050. Reload when script files are missing

- **Status**: Accepted
- **Date**: 2026-12-28
- **Requirements**: PRD 6.2, Issue #195

## Context

A deploy takes seconds to spread. One location can send the new HTML while another answers 404 for its files, and the page breaks until the visitor reloads. On production this lasted 14 seconds.

## Decision

An inline script in both root layouts watches for a failed script or style file under `/_next/static/`. It reloads the page after 0.5, 2, 5, and 10 seconds, at most four times a minute, counted in `sessionStorage`.

It does not reload when the visitor has typed, when the connection is down, or when it cannot store the count.

## Trade-offs

- **Gain**: A visitor never reloads by hand. No change to the build or the deploy.
- **Accept**: A page can take several seconds to work during a deploy. A page with typed text stays as it is.
- **Reversal**: Low — one script.

## Rejected alternatives

- Keep the previous release's files: helps open pages, not new pages that reach the old version.
- Deploy files before HTML: two deploys for each merge, with no proof that the files arrived everywhere.
- Copy files to R2 at build time: every build writes to production storage.
