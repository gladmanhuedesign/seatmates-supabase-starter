ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS first_name text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS last_name text NOT NULL DEFAULT '';
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE fn text := left(trim(coalesce(NEW.raw_user_meta_data->>'first_name','')),40);
        ln text := left(trim(coalesce(NEW.raw_user_meta_data->>'last_name','')),40);
BEGIN
  INSERT INTO public.profiles (id, first_name, last_name, display_name)
  VALUES (NEW.id, fn, ln, trim(fn || ' ' || ln)) ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;