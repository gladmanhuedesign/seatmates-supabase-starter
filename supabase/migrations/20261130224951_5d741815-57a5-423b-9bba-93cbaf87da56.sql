CREATE OR REPLACE FUNCTION public.seed_draft_favorites()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'open' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'open') THEN
    INSERT INTO public.game_favorites (group_id, team_game_id, user_id)
    SELECT p.group_id, p.team_game_id, p.user_id
    FROM public.game_preferences p
    WHERE p.group_id = NEW.group_id AND p.preference = 'want'
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.seed_draft_favorites() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER drafts_seed_favorites AFTER INSERT OR UPDATE OF status ON public.drafts
FOR EACH ROW EXECUTE FUNCTION public.seed_draft_favorites();
INSERT INTO public.game_favorites (group_id, team_game_id, user_id)
SELECT p.group_id, p.team_game_id, p.user_id
FROM public.game_preferences p JOIN public.drafts d ON d.group_id = p.group_id AND d.status = 'open'
WHERE p.preference = 'want'
ON CONFLICT DO NOTHING;