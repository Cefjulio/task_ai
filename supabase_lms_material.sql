-- LMS pages: what kind of material each page has (video, mind_map, flash_cards, quiz; empty = not set).
-- Run once in the Supabase SQL editor. Safe to re-run.

ALTER TABLE public.lms_lessons
    ADD COLUMN IF NOT EXISTS material_type TEXT;

-- The existing "Enable all for all users" policy on lms_lessons already covers the new column.
