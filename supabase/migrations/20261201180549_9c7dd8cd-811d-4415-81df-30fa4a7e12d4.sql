CREATE TABLE public.circle_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text,
  phone text,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.circle_contacts TO service_role;
ALTER TABLE public.circle_contacts ENABLE ROW LEVEL SECURITY;
CREATE INDEX circle_contacts_group_owner_idx ON public.circle_contacts(group_id, owner_user_id);
CREATE UNIQUE INDEX circle_contacts_owner_email_idx ON public.circle_contacts(group_id, owner_user_id, lower(email)) WHERE email IS NOT NULL;
CREATE TRIGGER circle_contacts_updated BEFORE UPDATE ON public.circle_contacts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE OR REPLACE FUNCTION public.circle_contacts_validate() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  NEW.first_name := left(trim(NEW.first_name),40);
  NEW.last_name := left(trim(NEW.last_name),40);
  NEW.email := nullif(lower(trim(coalesce(NEW.email,''))),'');
  NEW.phone := nullif(trim(coalesce(NEW.phone,'')),'');
  IF NEW.first_name = '' OR NEW.last_name = '' THEN RAISE EXCEPTION 'Add a first and last name'; END IF;
  IF NEW.email IS NULL AND NEW.phone IS NULL THEN RAISE EXCEPTION 'Add an email or phone number'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER circle_contacts_validate BEFORE INSERT OR UPDATE ON public.circle_contacts FOR EACH ROW EXECUTE FUNCTION public.circle_contacts_validate();