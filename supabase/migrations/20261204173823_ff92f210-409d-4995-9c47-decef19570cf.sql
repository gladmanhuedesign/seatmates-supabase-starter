REVOKE ALL ON public.team_color_settings FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.propagate_team_color_settings() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 UPDATE public.teams SET primary_color = NEW.primary_color, secondary_color = NEW.secondary_color WHERE league_id = NEW.league_id AND code = NEW.code;
 RETURN NEW;
END;
$$;
-- Run through the migration tool. All test changes roll back in a subtransaction.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.team_color_settings (league_id, code, primary_color, secondary_color, customized)
    VALUES (57, 'DET', '#123456', '#ABCDEF', true)
    ON CONFLICT (league_id, code) DO UPDATE SET primary_color = EXCLUDED.primary_color, secondary_color = EXCLUDED.secondary_color, customized = true;
    IF EXISTS (SELECT 1 FROM public.teams WHERE league_id = 57 AND code = 'DET' AND (primary_color <> '#123456' OR secondary_color <> '#ABCDEF')) THEN
      RAISE EXCEPTION 'Saved colors must reach every existing season';
    END IF;
    INSERT INTO public.teams (external_id, league_id, season, name, code, primary_color, secondary_color)
    VALUES (17, 57, 'color-regression-test', 'Color regression team', 'DET', '#CE2028', '#000000');
    IF NOT EXISTS (SELECT 1 FROM public.teams WHERE season = 'color-regression-test' AND primary_color = '#123456' AND secondary_color = '#ABCDEF') THEN
      RAISE EXCEPTION 'Future seasons must inherit custom colors';
    END IF;
    UPDATE public.teams SET primary_color = '#CE2028', secondary_color = '#000000' WHERE league_id = 57 AND code = 'DET';
    IF EXISTS (SELECT 1 FROM public.teams WHERE league_id = 57 AND code = 'DET' AND (primary_color <> '#123456' OR secondary_color <> '#ABCDEF')) THEN
      RAISE EXCEPTION 'Schedule refresh must preserve custom colors';
    END IF;
    UPDATE public.team_color_settings SET primary_color = '#CE2028', secondary_color = '#000000', customized = false WHERE league_id = 57 AND code = 'DET';
    IF EXISTS (SELECT 1 FROM public.teams WHERE league_id = 57 AND code = 'DET' AND (primary_color <> '#CE2028' OR secondary_color <> '#000000')) THEN
      RAISE EXCEPTION 'Restore must reset every season';
    END IF;
    IF has_table_privilege('authenticated', 'public.team_color_settings', 'INSERT') OR has_table_privilege('anon', 'public.team_color_settings', 'UPDATE') THEN
      RAISE EXCEPTION 'Browser users must not change settings directly';
    END IF;
    RAISE EXCEPTION 'COLOR_TEST_ROLLBACK';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'COLOR_TEST_ROLLBACK' THEN RAISE; END IF;
  END;
END;
$$;