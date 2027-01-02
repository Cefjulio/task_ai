-- Folders and subfolders for books and flash card decks.
-- Run once in the Supabase SQL editor (after supabase_login_and_garage.sql). Safe to re-run.
-- If the editor asks, choose "Run without RLS": this script switches RLS on itself.
-- Your books and decks are not touched: this only adds one new table.

BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.is_owner()') IS NULL THEN
        RAISE EXCEPTION 'Run supabase_login_and_garage.sql first. Nothing was changed.';
    END IF;
END $$;

-- One row per folder ("folder:<id>") and one per book or deck that sits in a folder ("item:<id>")
CREATE TABLE IF NOT EXISTS public.library_folders (
    key TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only you can read or change it
DO $$
DECLARE
    p RECORD;
BEGIN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.library_folders TO authenticated;
    ALTER TABLE public.library_folders ENABLE ROW LEVEL SECURITY;
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'library_folders' LOOP
        EXECUTE format('DROP POLICY %I ON public.library_folders', p.policyname);
    END LOOP;
    CREATE POLICY "owner only" ON public.library_folders FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
END $$;

COMMIT;

-- Report: one row, protected, "owner only"
SELECT t.tablename AS table_name,
       t.rowsecurity AS protected,
       coalesce(string_agg(p.policyname, ', '), '(none)') AS rules
FROM pg_tables t
LEFT JOIN pg_policies p ON p.schemaname = t.schemaname AND p.tablename = t.tablename
WHERE t.schemaname = 'public' AND t.tablename = 'library_folders'
GROUP BY t.tablename, t.rowsecurity;
