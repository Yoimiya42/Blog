# 0040. PNG and WebP orientation stays dropped

- **Status**: Accepted
- **Date**: 2026-12-20
- **Requirements**: FR-ADMIN-06

## Context

TD-004 asked whether PNG and WebP uploads should keep EXIF orientation by blanking only the GPS IFD, as JPEG does. Today the whole EXIF chunk is removed, so a rotated PNG or WebP is stored and shown unrotated.

## Decision

- PNG and WebP keep losing the whole EXIF chunk.
- `processImage` reports a removed orientation from 2 to 8 as `droppedOrientation`; the `media.upload` log carries it. This makes the TD-004 trigger visible in Workers Logs.
- Revisit when the log shows a dropped orientation.

## Trade-offs

- **Gain**: No PNG CRC rewrite and no new decoder path. The owner's camera and phone uploads are JPEG (ADR-0022, #65), and PNG and WebP sources such as screenshots and exports write upright pixels.
- **Accept**: A rotated PNG or WebP still displays unrotated until the owner re-exports it.
- **Reversal**: Low — strip only the GPS IFD in the chunk, recompute the PNG CRC, and swap stored dimensions for orientations 5 to 8.

## Rejected alternatives

- Keep orientation now: work for a case not yet observed.
- Reject rotated PNG and WebP uploads: blocks a usable image over a cosmetic fault.
