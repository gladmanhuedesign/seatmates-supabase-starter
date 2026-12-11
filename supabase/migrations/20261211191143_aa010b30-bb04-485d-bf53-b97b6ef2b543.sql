-- Phone numbers are typed freely in circles and stored as E.164 digits by Auth; compare digits, US 10-digit gets a leading 1.
CREATE OR REPLACE FUNCTION public.normalize_contact_phone(p text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
 SELECT CASE WHEN d='' THEN NULL WHEN length(d)=10 THEN '1'||d ELSE d END
 FROM (SELECT regexp_replace(coalesce(p,''),'\D','','g') d) x
$$;

CREATE OR REPLACE FUNCTION public.signup_gate(p_email text, p_phone text, p_claim_token text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE em text := nullif(lower(trim(coalesce(p_email,''))),''); ph text := public.normalize_contact_phone(p_phone);
BEGIN
 IF p_claim_token IS NOT NULL AND p_claim_token<>'' THEN
  IF EXISTS(SELECT 1 FROM offer_contact_invites i JOIN circle_contacts c ON c.id=i.contact_id JOIN offers o ON o.id=i.offer_id JOIN team_games g ON g.id=o.team_game_id
   WHERE i.token=p_claim_token AND i.passed_at IS NULL AND c.user_id IS NULL AND o.status IN('open','awarded') AND g.starts_at>now()
     AND ((em IS NOT NULL AND c.email=em) OR (ph IS NOT NULL AND public.normalize_contact_phone(c.phone)=ph))) THEN RETURN true; END IF;
 END IF;
 IF em IS NOT NULL AND (public.signup_allowed(em) OR EXISTS(SELECT 1 FROM circle_contacts WHERE email=em)) THEN RETURN true; END IF;
 IF ph IS NOT NULL AND EXISTS(SELECT 1 FROM circle_contacts WHERE public.normalize_contact_phone(phone)=ph) THEN RETURN true; END IF;
 -- Phone-only sign-ups without a claim token were never waitlist-gated; keep that unchanged.
 IF em IS NULL AND ph IS NOT NULL AND (p_claim_token IS NULL OR p_claim_token='') THEN RETURN true; END IF;
 RETURN em IS NULL AND ph IS NULL;
END $$;
REVOKE ALL ON FUNCTION public.signup_gate(text,text,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.enforce_waitlist_signup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF NOT public.signup_gate(NEW.email, NEW.phone, NEW.raw_user_meta_data->>'claim_token') THEN
  RAISE EXCEPTION 'ROWBIRD_WAITLIST: this email is not approved yet';
 END IF;
 RETURN NEW;
END $$;

-- Links unlinked circle contacts to a user by VERIFIED email/phone only. Never touches group_roles.
CREATE OR REPLACE FUNCTION public.friend_link_contacts_for(p_user uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE u record; n integer;
BEGIN
 SELECT email, email_confirmed_at, phone, phone_confirmed_at INTO u FROM auth.users WHERE id=p_user;
 IF NOT FOUND THEN RETURN 0; END IF;
 UPDATE circle_contacts c SET user_id=p_user WHERE c.user_id IS NULL AND (
  (u.email_confirmed_at IS NOT NULL AND coalesce(u.email,'')<>'' AND c.email=lower(u.email))
  OR (u.phone_confirmed_at IS NOT NULL AND coalesce(u.phone,'')<>'' AND public.normalize_contact_phone(c.phone)=public.normalize_contact_phone(u.phone)));
 GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.friend_link_contacts_for(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.friend_link_contacts()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 RETURN public.friend_link_contacts_for(auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.friend_link_contacts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.friend_link_contacts() TO authenticated;

CREATE OR REPLACE FUNCTION public.friend_is_linked()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM circle_contacts WHERE user_id=auth.uid())
$$;
REVOKE ALL ON FUNCTION public.friend_is_linked() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.friend_is_linked() TO authenticated;

-- Link a contact to an existing verified account when a member adds or edits it.
CREATE OR REPLACE FUNCTION public.link_circle_contact_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF TG_OP='UPDATE' AND (NEW.email IS DISTINCT FROM OLD.email OR NEW.phone IS DISTINCT FROM OLD.phone) THEN NEW.user_id:=NULL; END IF;
 IF NEW.user_id IS NULL THEN
  SELECT u.id INTO NEW.user_id FROM auth.users u WHERE
   (NEW.email IS NOT NULL AND u.email_confirmed_at IS NOT NULL AND lower(u.email)=NEW.email)
   OR (NEW.phone IS NOT NULL AND u.phone_confirmed_at IS NOT NULL AND coalesce(u.phone,'')<>'' AND public.normalize_contact_phone(u.phone)=public.normalize_contact_phone(NEW.phone))
  ORDER BY u.created_at LIMIT 1;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.link_circle_contact_user() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS link_circle_contact_user ON public.circle_contacts;
CREATE TRIGGER link_circle_contact_user BEFORE INSERT OR UPDATE ON public.circle_contacts FOR EACH ROW EXECUTE FUNCTION public.link_circle_contact_user();

COMMENT ON TYPE public.group_role IS 'The friend value is intentionally unused: circle friends never get group_roles rows; their access comes only from circle_contacts.user_id.';