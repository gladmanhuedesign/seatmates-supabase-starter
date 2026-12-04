CREATE TABLE public.team_color_settings (
 league_id integer NOT NULL,
 code text NOT NULL,
 primary_color text NOT NULL CHECK (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
 secondary_color text NOT NULL CHECK (secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
 customized boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (league_id, code)
);
GRANT ALL ON public.team_color_settings TO service_role;
ALTER TABLE public.team_color_settings ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER team_color_settings_updated BEFORE UPDATE ON public.team_color_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE FUNCTION public.apply_team_color_override() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE palette public.team_color_settings%ROWTYPE;
BEGIN
 SELECT * INTO palette FROM public.team_color_settings WHERE league_id = NEW.league_id AND code = NEW.code AND customized;
 IF FOUND THEN NEW.primary_color := palette.primary_color; NEW.secondary_color := palette.secondary_color; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER teams_color_override BEFORE INSERT OR UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.apply_team_color_override();
CREATE FUNCTION public.propagate_team_color_settings() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 UPDATE public.teams SET primary_color = NEW.primary_color, secondary_color = NEW.secondary_color, updated_at = now() WHERE league_id = NEW.league_id AND code = NEW.code;
 RETURN NEW;
END;
$$;
CREATE TRIGGER team_color_settings_propagate AFTER INSERT OR UPDATE ON public.team_color_settings FOR EACH ROW EXECUTE FUNCTION public.propagate_team_color_settings();
REVOKE EXECUTE ON FUNCTION public.apply_team_color_override() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.propagate_team_color_settings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_team_color_override() TO service_role;
GRANT EXECUTE ON FUNCTION public.propagate_team_color_settings() TO service_role;