ALTER TABLE public.waitlist ADD COLUMN custom_team text CHECK (custom_team IS NULL OR length(custom_team) BETWEEN 1 AND 60);
ALTER TABLE public.waitlist ADD COLUMN custom_league text CHECK (custom_league IS NULL OR length(custom_league) BETWEEN 1 AND 24);
COMMENT ON COLUMN public.waitlist.custom_team IS 'Team name typed by someone whose team is not in the list';
COMMENT ON COLUMN public.waitlist.custom_league IS 'League typed alongside custom_team, e.g. MLS or NFL';