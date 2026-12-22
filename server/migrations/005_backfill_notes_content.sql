-- Migration 003 copied body to content only WHERE content IS NOT NULL,
-- but content had just been added, so it was NULL for every existing note
-- and nothing was copied. Backfill the rows it missed.
UPDATE notes SET content = body WHERE content IS NULL;