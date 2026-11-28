CREATE TABLE public.waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text NOT NULL,
  team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  group_size integer NOT NULL CHECK (group_size BETWEEN 1 AND 50),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','approved')),
  approved_at timestamptz,
  approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX waitlist_email_key ON public.waitlist (lower(email));
CREATE INDEX waitlist_status_idx ON public.waitlist (status, created_at);
CREATE INDEX waitlist_team_idx ON public.waitlist (team_id);
GRANT ALL ON public.waitlist TO service_role;
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER waitlist_updated_at BEFORE UPDATE ON public.waitlist FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TYPE public.app_role AS ENUM ('admin');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE lower(email) = 'dan.j.corcoran@gmail.com'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.signup_allowed(_email text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT lower(_email) = 'dan.j.corcoran@gmail.com'
    OR EXISTS (SELECT 1 FROM public.waitlist WHERE lower(email) = lower(_email) AND status = 'approved')
    OR EXISTS (SELECT 1 FROM public.group_invites WHERE lower(email) = lower(_email) AND accepted_by IS NULL)
$$;
REVOKE EXECUTE ON FUNCTION public.signup_allowed(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.enforce_waitlist_signup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email IS NOT NULL AND NEW.email <> '' AND NOT public.signup_allowed(NEW.email) THEN
    RAISE EXCEPTION 'ROWBIRD_WAITLIST: this email is not approved yet';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER enforce_waitlist_signup BEFORE INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.enforce_waitlist_signup();