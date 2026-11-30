-- Live draft pick clock: each pick gets a time limit, and when it lapses the draft picks for that person.
ALTER TABLE public.drafts
  ADD COLUMN IF NOT EXISTS pick_seconds integer NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS pick_deadline_at timestamptz;

ALTER TABLE public.drafts DROP CONSTRAINT IF EXISTS drafts_pick_seconds_check;
ALTER TABLE public.drafts ADD CONSTRAINT drafts_pick_seconds_check CHECK (pick_seconds BETWEEN 10 AND 1800);

-- Drafts already running get their first countdown from now.
UPDATE public.drafts
   SET pick_deadline_at = now() + make_interval(secs => pick_seconds)
 WHERE status = 'open' AND pick_deadline_at IS NULL;
