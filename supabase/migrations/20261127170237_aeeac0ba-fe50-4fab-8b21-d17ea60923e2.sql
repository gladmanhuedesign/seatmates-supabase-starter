-- Members say which games they can and can't attend before games are handed out.
CREATE TABLE public.game_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  team_game_id uuid NOT NULL REFERENCES public.team_games(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  preference text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, team_game_id, user_id),
  CONSTRAINT game_preferences_preference_check CHECK (preference IN ('cant','want'))
);
GRANT ALL ON public.game_preferences TO service_role;
ALTER TABLE public.game_preferences ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS game_preferences_group_user_idx ON public.game_preferences (group_id, user_id);
CREATE TRIGGER game_preferences_updated_at BEFORE UPDATE ON public.game_preferences FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- The admin's answer window, and the moment answers lock.
ALTER TABLE public.groups ADD COLUMN IF NOT EXISTS pref_deadline timestamptz, ADD COLUMN IF NOT EXISTS assign_started_at timestamptz;
ALTER TABLE public.group_members ADD COLUMN IF NOT EXISTS prefs_submitted_at timestamptz;