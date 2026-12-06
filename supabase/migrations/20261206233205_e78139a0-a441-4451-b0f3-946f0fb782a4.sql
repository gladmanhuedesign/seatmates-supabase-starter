ALTER TABLE public.waitlist ADD COLUMN source text;

CREATE TABLE public.guide_template_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  team text,
  wants_updates boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'guide:free-season-ticket-draft-template',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.guide_template_requests TO service_role;
ALTER TABLE public.guide_template_requests ENABLE ROW LEVEL SECURITY;

CREATE INDEX guide_template_requests_email_created_at_idx
  ON public.guide_template_requests (lower(email), created_at DESC);

CREATE OR REPLACE FUNCTION public.request_guide_template(
  p_email text,
  p_team text,
  p_wants_updates boolean,
  p_source text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_email text := lower(trim(p_email));
  request_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(normalized_email, 0));
  IF EXISTS (
    SELECT 1 FROM public.guide_template_requests
    WHERE lower(email) = normalized_email
      AND created_at > now() - interval '24 hours'
  ) THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.guide_template_requests (email, team, wants_updates, source)
  VALUES (normalized_email, nullif(trim(coalesce(p_team, '')), ''), coalesce(p_wants_updates, false), p_source)
  RETURNING id INTO request_id;
  RETURN request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.request_guide_template(text, text, boolean, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_guide_template(text, text, boolean, text) TO service_role;