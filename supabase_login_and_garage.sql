-- 1) Locks your data so only YOUR account can read or change it.  2) Creates the Garage table.
-- Run once in the Supabase SQL editor, AFTER you have:
--    a. created your account        (Authentication > Users > Add user, with "Auto Confirm User")
--    b. turned OFF new sign-ups     (Authentication > Sign In / Providers > "Allow new users to sign up")
--    c. signed in to the app successfully
-- Safe to re-run.

BEGIN;

DO $$
DECLARE how_many int;
BEGIN
    SELECT count(*) INTO how_many FROM auth.users;
    IF how_many <> 1 THEN
        RAISE EXCEPTION 'Expected exactly 1 user in Authentication > Users but found %. Create your account (and delete any you do not recognise), then run this again. Nothing was changed.', how_many;
    END IF;
END $$;

-- Who the owner is. No email is written here, so this file is safe in a public repository.
CREATE TABLE IF NOT EXISTS public.app_owners (
    user_id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE
);
ALTER TABLE public.app_owners ENABLE ROW LEVEL SECURITY; -- no policy: not reachable through the API
INSERT INTO public.app_owners (user_id) SELECT id FROM auth.users ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_owner() RETURNS BOOLEAN
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM public.app_owners WHERE user_id = auth.uid()) $$;

-- Garage: one row per car; its maintenance plan, history and problems live in `data`
CREATE TABLE IF NOT EXISTS public.garage_cars (
    id UUID PRIMARY KEY,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.garage_cars TO authenticated;

-- Replace every existing rule on the app's tables with "owner only"
DO $$
DECLARE
    t TEXT;
    p RECORD;
BEGIN
    FOREACH t IN ARRAY ARRAY['books','goals','health_logs','health_tags','lms_courses','lms_lessons',
                             'plans','settings','study_items','tags','tasks','garage_cars'] LOOP
        IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
            EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
        END LOOP;
        EXECUTE format('CREATE POLICY "owner only" ON public.%I FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner())', t);
    END LOOP;
END $$;

-- Uploaded book files: only you can add, replace or delete them
DO $$
DECLARE p RECORD;
BEGIN
    FOR p IN SELECT policyname FROM pg_policies
             WHERE schemaname = 'storage' AND tablename = 'objects'
               AND (coalesce(qual, '') ILIKE '%books%' OR coalesce(with_check, '') ILIKE '%books%') LOOP
        EXECUTE format('DROP POLICY %I ON storage.objects', p.policyname);
    END LOOP;
    CREATE POLICY "owner manages book files" ON storage.objects FOR ALL TO authenticated
        USING (bucket_id = 'books' AND public.is_owner())
        WITH CHECK (bucket_id = 'books' AND public.is_owner());
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Could not change file rules; set them in Storage > Policies.';
END $$;

COMMIT;

-- Report: every table should say "owner only" (app_owners shows none, which is correct)
SELECT t.tablename AS table_name,
       t.rowsecurity AS protected,
       coalesce(string_agg(p.policyname, ', '), '(no access through the API)') AS rules
FROM pg_tables t
LEFT JOIN pg_policies p ON p.schemaname = t.schemaname AND p.tablename = t.tablename
WHERE t.schemaname = 'public'
GROUP BY t.tablename, t.rowsecurity
ORDER BY t.tablename;
