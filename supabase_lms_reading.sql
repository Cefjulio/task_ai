-- LMS "Reading" area: manual pins + the data behind the automatic pin rotation.
-- Run once in the Supabase SQL editor. Safe to re-run.

ALTER TABLE public.lms_courses
    ADD COLUMN IF NOT EXISTS pinned BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS last_read_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS unpinned_at TIMESTAMPTZ;

-- The existing "Enable all for all users" policy on lms_courses already covers the new columns.
