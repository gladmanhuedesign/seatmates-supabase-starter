CREATE INDEX IF NOT EXISTS game_preferences_team_game_id_idx ON public.game_preferences (team_game_id);
CREATE INDEX IF NOT EXISTS game_preferences_user_id_idx ON public.game_preferences (user_id);