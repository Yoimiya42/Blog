# 0045. Local copy of unsent text

- **Status**: Accepted
- **Date**: 2026-12-27
- **Requirements**: FR-ADMIN-10

## Context

Autosave needs the server. On a phone a lost connection, an app switch, or a closed tab can end the page before the text is sent.

## Decision

- While a post's title or body, or a moment, differs from the server, the browser keeps one copy in `localStorage`, with the version it was based on. A successful save removes it.
- On open, a copy based on the current server version is restored. If the server is newer, the owner chooses one; the other is discarded.
- A draft is saved as soon as the connection returns. A moment and a published post wait for the owner, because sending them publishes.
- A save that fails for lack of a connection keeps the page and the text.

## Trade-offs

- **Gain**: No typed text depends on the connection.
- **Accept**: The copy is readable on the device, sign-out keeps it, and Safari may delete it after seven days without a visit. Fields of the publish dialog are not covered.
- **Reversal**: Low; no server data changes.

## Rejected alternatives

- IndexedDB: asynchronous, so a write may not finish while the page closes.
- Merging both versions: unreliable for rich text.
