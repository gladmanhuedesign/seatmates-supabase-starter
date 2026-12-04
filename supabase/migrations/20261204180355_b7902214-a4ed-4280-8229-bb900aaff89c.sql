CREATE TABLE public.stadium_photos (
 team_name text NOT NULL, view_type text NOT NULL CHECK (view_type IN ('interior','exterior')),
 storage_path text, venue text NOT NULL DEFAULT '', credit text NOT NULL DEFAULT '', license text NOT NULL DEFAULT '', source text NOT NULL DEFAULT '', license_url text NOT NULL DEFAULT '', original_url text NOT NULL DEFAULT '', quality_score integer NOT NULL DEFAULT 0,
 pinned boolean NOT NULL DEFAULT false, last_checked_at timestamptz, last_error text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(team_name,view_type)
);
GRANT SELECT ON public.stadium_photos TO anon, authenticated;
GRANT ALL ON public.stadium_photos TO service_role;
ALTER TABLE public.stadium_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public stadium photo metadata" ON public.stadium_photos FOR SELECT TO anon,authenticated USING (true);
CREATE TRIGGER stadium_photos_updated BEFORE UPDATE ON public.stadium_photos FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();