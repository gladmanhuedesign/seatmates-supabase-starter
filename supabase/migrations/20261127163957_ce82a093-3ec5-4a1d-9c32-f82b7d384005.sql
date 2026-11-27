-- Group setup: plan type (full season vs subset) and how games are handed out.
ALTER TABLE public.groups
  ADD COLUMN IF NOT EXISTS plan_type text NOT NULL DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS assign_method text NOT NULL DEFAULT 'manual';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'groups_plan_type_check') THEN
    ALTER TABLE public.groups ADD CONSTRAINT groups_plan_type_check CHECK (plan_type IN ('full','subset'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'groups_assign_method_check') THEN
    ALTER TABLE public.groups ADD CONSTRAINT groups_assign_method_check CHECK (assign_method IN ('manual','auto','draft','random'));
  END IF;
END $$;

-- Which home games a subset plan covers. Full-season groups store nothing here.
CREATE TABLE public.group_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  team_game_id uuid NOT NULL REFERENCES public.team_games(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, team_game_id)
);

CREATE INDEX IF NOT EXISTS group_games_group_id_idx ON public.group_games (group_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.group_games TO authenticated;
GRANT ALL ON public.group_games TO service_role;

ALTER TABLE public.group_games ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS update_groups_updated_at ON public.groups;
CREATE TRIGGER update_groups_updated_at BEFORE UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();