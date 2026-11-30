CREATE TABLE public.game_favorites (
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  team_game_id uuid NOT NULL REFERENCES public.team_games(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, team_game_id, user_id)
);
GRANT ALL ON public.game_favorites TO service_role;
ALTER TABLE public.game_favorites ENABLE ROW LEVEL SECURITY;