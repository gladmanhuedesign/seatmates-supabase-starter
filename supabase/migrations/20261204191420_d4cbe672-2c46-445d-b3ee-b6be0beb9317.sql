ALTER TABLE public.team_color_settings ADD COLUMN pill_border_color text, ADD COLUMN pill_background_color text, ADD COLUMN pill_text_color text;
ALTER TABLE public.teams ADD COLUMN pill_border_color text, ADD COLUMN pill_background_color text, ADD COLUMN pill_text_color text;
CREATE OR REPLACE FUNCTION public.apply_team_color_override() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE palette public.team_color_settings%ROWTYPE;
BEGIN
 SELECT * INTO palette FROM public.team_color_settings WHERE league_id=NEW.league_id AND code=NEW.code AND customized;
 IF FOUND THEN
 NEW.primary_color:=palette.primary_color; NEW.secondary_color:=palette.secondary_color;
 NEW.pill_border_color:=palette.pill_border_color; NEW.pill_background_color:=palette.pill_background_color; NEW.pill_text_color:=palette.pill_text_color;
 END IF;
 RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.propagate_team_color_settings() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
BEGIN
 UPDATE public.teams SET primary_color=NEW.primary_color, secondary_color=NEW.secondary_color, pill_border_color=NEW.pill_border_color, pill_background_color=NEW.pill_background_color, pill_text_color=NEW.pill_text_color WHERE league_id=NEW.league_id AND code=NEW.code;
 RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.validate_team_pill_colors() RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
BEGIN
 IF (NEW.pill_border_color IS NOT NULL AND NEW.pill_border_color !~ '^#[0-9A-Fa-f]{6}$') OR (NEW.pill_background_color IS NOT NULL AND NEW.pill_background_color !~ '^#[0-9A-Fa-f]{6}$') OR (NEW.pill_text_color IS NOT NULL AND NEW.pill_text_color !~ '^#[0-9A-Fa-f]{6}$') THEN RAISE EXCEPTION 'Pill colors must be six-digit hex colors'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER team_settings_pill_validation BEFORE INSERT OR UPDATE ON public.team_color_settings FOR EACH ROW EXECUTE FUNCTION public.validate_team_pill_colors();
CREATE TRIGGER teams_pill_validation BEFORE INSERT OR UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.validate_team_pill_colors();