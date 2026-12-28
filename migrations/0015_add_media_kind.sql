-- UPLOAD is an image the owner added for a post, a moment, or a background.
-- COVER belongs to one life list entry and is deleted with it (ADR-0048).
-- Checked by the application, so a new kind needs no table rebuild.
ALTER TABLE media ADD COLUMN kind TEXT NOT NULL DEFAULT 'UPLOAD';
