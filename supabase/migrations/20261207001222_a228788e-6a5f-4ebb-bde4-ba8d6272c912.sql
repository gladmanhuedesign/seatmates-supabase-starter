ALTER TABLE public.groups ADD COLUMN is_demo boolean NOT NULL DEFAULT false;
CREATE TABLE public.demo_users (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.demo_users TO service_role;
ALTER TABLE public.demo_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No browser access to demo identities" ON public.demo_users FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE INDEX demo_users_group_idx ON public.demo_users(group_id);
CREATE TRIGGER demo_users_updated BEFORE UPDATE ON public.demo_users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.demo_member_allowed(p_group uuid, p_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM groups g WHERE g.id=p_group AND (NOT g.is_demo OR g.created_by=p_user OR EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id=p_user AND r.role='admin') OR EXISTS (SELECT 1 FROM demo_users d WHERE d.group_id=p_group AND d.user_id=p_user)));
$$;
REVOKE ALL ON FUNCTION public.demo_member_allowed(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.demo_member_allowed(uuid,uuid) TO service_role;

CREATE FUNCTION public.guard_demo_membership() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.demo_member_allowed(NEW.group_id,NEW.user_id) THEN RAISE EXCEPTION 'Demo groups are private to their owner and platform admins'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_demo_group_roles BEFORE INSERT OR UPDATE ON public.group_roles FOR EACH ROW EXECUTE FUNCTION public.guard_demo_membership();
CREATE TRIGGER guard_demo_group_members BEFORE INSERT OR UPDATE ON public.group_members FOR EACH ROW EXECUTE FUNCTION public.guard_demo_membership();

CREATE FUNCTION public.guard_demo_invitation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM groups WHERE id=NEW.group_id AND is_demo) THEN RAISE EXCEPTION 'Demo groups cannot invite people or add external contacts'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_demo_group_invites BEFORE INSERT OR UPDATE ON public.group_invites FOR EACH ROW EXECUTE FUNCTION public.guard_demo_invitation();
CREATE TRIGGER guard_demo_circle_contacts BEFORE INSERT OR UPDATE ON public.circle_contacts FOR EACH ROW EXECUTE FUNCTION public.guard_demo_invitation();

CREATE FUNCTION public.suppress_demo_notification() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM groups WHERE id=NEW.group_id AND is_demo) OR EXISTS (SELECT 1 FROM demo_users WHERE user_id=NEW.user_id) THEN RETURN NULL; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER suppress_demo_notifications BEFORE INSERT OR UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.suppress_demo_notification();

CREATE FUNCTION public.guard_demo_auth_identity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM demo_users WHERE user_id=NEW.id) AND (coalesce(NEW.email,'')<>'' OR coalesce(NEW.phone,'')<>'' OR coalesce(NEW.encrypted_password,'')<>'' OR NEW.banned_until IS DISTINCT FROM 'infinity'::timestamptz) THEN RAISE EXCEPTION 'Fictional demo accounts cannot sign in or have contact credentials'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_demo_auth_identity BEFORE UPDATE ON auth.users FOR EACH ROW EXECUTE FUNCTION public.guard_demo_auth_identity();
CREATE FUNCTION public.guard_demo_profile_contact() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM demo_users WHERE user_id=NEW.id) AND coalesce(NEW.transfer_email,'')<>'' THEN RAISE EXCEPTION 'Fictional demo members cannot have transfer emails'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_demo_profile_contact BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_demo_profile_contact();

REVOKE ALL ON FUNCTION public.guard_demo_membership(),public.guard_demo_invitation(),public.suppress_demo_notification(),public.guard_demo_auth_identity(),public.guard_demo_profile_contact() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.guard_demo_membership(),public.guard_demo_invitation(),public.suppress_demo_notification(),public.guard_demo_auth_identity(),public.guard_demo_profile_contact() TO service_role;