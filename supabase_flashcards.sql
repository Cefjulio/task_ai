-- Flash cards: decks, cards, streak / "continue later" state, and a place for card pictures.
-- Run once in the Supabase SQL editor (after supabase_login_and_garage.sql). Safe to re-run.
-- If the editor asks, choose "Run without RLS": this script switches RLS on itself.

BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.is_owner()') IS NULL THEN
        RAISE EXCEPTION 'Run supabase_login_and_garage.sql first. Nothing was changed.';
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.flashcard_decks (
    id UUID PRIMARY KEY,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.flashcard_cards (
    id UUID PRIMARY KEY,
    deck_id UUID NOT NULL REFERENCES public.flashcard_decks (id) ON DELETE CASCADE,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS flashcard_cards_deck_idx ON public.flashcard_cards (deck_id);

CREATE TABLE IF NOT EXISTS public.flashcard_state (
    key TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only you can read or change these
DO $$
DECLARE
    t TEXT;
    p RECORD;
BEGIN
    FOREACH t IN ARRAY ARRAY['flashcard_decks', 'flashcard_cards', 'flashcard_state'] LOOP
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
            EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
        END LOOP;
        EXECUTE format('CREATE POLICY "owner only" ON public.%I FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner())', t);
    END LOOP;
END $$;

-- Card pictures. Like the book PDFs, a picture can be opened by anyone who has its exact link;
-- only you can add, replace, delete or list them.
INSERT INTO storage.buckets (id, name, public) VALUES ('flashcards', 'flashcards', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DO $$
BEGIN
    DROP POLICY IF EXISTS "owner manages flashcard files" ON storage.objects;
    CREATE POLICY "owner manages flashcard files" ON storage.objects FOR ALL TO authenticated
        USING (bucket_id = 'flashcards' AND public.is_owner())
        WITH CHECK (bucket_id = 'flashcards' AND public.is_owner());
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Could not add the file rule; add it in Storage > Policies.';
END $$;

COMMIT;

-- Report: three rows, all protected, all "owner only"
SELECT t.tablename AS table_name,
       t.rowsecurity AS protected,
       coalesce(string_agg(p.policyname, ', '), '(none)') AS rules,
       EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'flashcards') AS picture_folder_ready
FROM pg_tables t
LEFT JOIN pg_policies p ON p.schemaname = t.schemaname AND p.tablename = t.tablename
WHERE t.schemaname = 'public' AND t.tablename LIKE 'flashcard%'
GROUP BY t.tablename, t.rowsecurity
ORDER BY t.tablename;
