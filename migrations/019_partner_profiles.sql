-- Partner photo and general information, entered by staff in the partner form.
-- The photo is a small JPEG, PNG or WEBP data URL (the site shrinks it before saving)
-- and is shown to staff only. Apply after migrations 001 through 018. Safe to run again.
BEGIN;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS about TEXT NOT NULL DEFAULT '';
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS photo TEXT;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='partners_about_length') THEN
  ALTER TABLE public.partners ADD CONSTRAINT partners_about_length CHECK (length(about)<=1000);
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='partners_photo_format') THEN
  ALTER TABLE public.partners ADD CONSTRAINT partners_photo_format CHECK (photo IS NULL OR (photo ~ '^data:image/(jpeg|png|webp);base64,' AND length(photo)<=420000));
 END IF;
END $$;

-- The site saves photos and descriptions only once this function exists.
CREATE OR REPLACE FUNCTION public.zar_partner_profiles_ready() RETURNS BOOLEAN LANGUAGE sql SET search_path=public,pg_temp AS $$ SELECT true $$;
REVOKE ALL ON FUNCTION public.zar_partner_profiles_ready() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.zar_partner_profiles_ready() TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
