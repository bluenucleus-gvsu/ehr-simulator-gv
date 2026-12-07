ALTER TABLE public.case_images
  ADD COLUMN phase integer NOT NULL DEFAULT 1,
  ADD COLUMN is_in_presim boolean NOT NULL DEFAULT true,
  ADD COLUMN title text,
  ADD COLUMN description text,
  ADD COLUMN time_offset integer,
  ADD COLUMN provider text,
  ADD COLUMN department text;

ALTER TABLE public.case_images ALTER COLUMN case_id SET NOT NULL;

CREATE TABLE public.case_media_releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.case_sessions(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.case_images(id) ON DELETE CASCADE,
  released_at timestamptz NOT NULL DEFAULT now(),
  released_by uuid REFERENCES auth.users(id),
  UNIQUE (session_id, item_id)
);

CREATE INDEX idx_case_media_releases_item
  ON public.case_media_releases (item_id);

ALTER TABLE public.case_media_releases REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    JOIN pg_class c ON c.oid = pr.prrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE p.pubname = 'supabase_realtime'
      AND n.nspname = 'public'
      AND c.relname = 'case_media_releases'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.case_media_releases;
  END IF;
END
$$;


DROP FUNCTION IF EXISTS public.case_builder_replace_media(uuid, jsonb);
