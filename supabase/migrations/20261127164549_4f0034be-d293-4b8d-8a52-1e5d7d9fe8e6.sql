ALTER TABLE public.groups ADD COLUMN split_people_count integer NOT NULL DEFAULT 1 CHECK (split_people_count BETWEEN 1 AND 12);
CREATE TABLE public.group_invites (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
 name text NOT NULL DEFAULT '',
 email text NOT NULL,
 share_weight numeric NOT NULL DEFAULT 1 CHECK (share_weight > 0),
 accepted_by uuid REFERENCES public.profiles(id),
 accepted_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(group_id,email)
);
GRANT ALL ON public.group_invites TO service_role;
ALTER TABLE public.group_invites ENABLE ROW LEVEL SECURITY;
CREATE INDEX group_invites_accepted_by_idx ON public.group_invites(accepted_by);
CREATE TRIGGER group_invites_updated_at BEFORE UPDATE ON public.group_invites FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();