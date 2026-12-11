ALTER TABLE public.groups ALTER COLUMN friend_code DROP NOT NULL;
ALTER TABLE public.groups ALTER COLUMN friend_code DROP DEFAULT;
COMMENT ON COLUMN public.groups.friend_code IS 'Retired: friend links no longer join anyone. Kept nullable for history.';
COMMENT ON TYPE public.group_role IS 'friend value is retired, never assign. Circle Friends (circle_contacts.user_id) is the only friend model.';

CREATE OR REPLACE FUNCTION public.retire_friend_roles() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; v_owner uuid; v_email text; v_phone text; n integer := 0;
BEGIN
  -- Mixed roles: drop only 'friend'.
  DELETE FROM group_roles f WHERE f.role = 'friend'
    AND EXISTS (SELECT 1 FROM group_roles o WHERE o.group_id = f.group_id AND o.user_id = f.user_id AND o.role <> 'friend');
  FOR r IN SELECT DISTINCT f.group_id, f.user_id FROM group_roles f WHERE f.role = 'friend' LOOP
    IF EXISTS (SELECT 1 FROM seat_holdings WHERE group_id = r.group_id AND holder_id = r.user_id)
       OR EXISTS (SELECT 1 FROM ledger_entries WHERE group_id = r.group_id AND r.user_id IN (from_user, to_user))
       OR EXISTS (SELECT 1 FROM handoffs WHERE group_id = r.group_id AND r.user_id IN (buyer_id, seller_id, sender_id)) THEN
      RAISE EXCEPTION 'friend-role user % has seats or payments in group %', r.user_id, r.group_id;
    END IF;
    SELECT user_id INTO v_owner FROM group_roles WHERE group_id = r.group_id AND role = 'owner' ORDER BY id LIMIT 1;
    SELECT CASE WHEN email_confirmed_at IS NOT NULL THEN lower(email) END,
           CASE WHEN phone_confirmed_at IS NOT NULL THEN normalize_contact_phone(phone) END
      INTO v_email, v_phone FROM auth.users WHERE id = r.user_id;
    IF v_owner IS NOT NULL AND v_owner <> r.user_id AND (v_email IS NOT NULL OR v_phone IS NOT NULL)
       AND NOT EXISTS (SELECT 1 FROM circle_contacts c WHERE c.group_id = r.group_id AND c.owner_user_id = v_owner
         AND ((v_email IS NOT NULL AND lower(c.email) = v_email) OR (v_phone IS NOT NULL AND c.phone = v_phone) OR c.user_id = r.user_id)) THEN
      INSERT INTO circle_contacts (group_id, owner_user_id, first_name, last_name, email, phone, user_id)
      SELECT r.group_id, v_owner, coalesce(nullif(p.first_name, ''), p.display_name, 'Friend'), coalesce(p.last_name, ''), v_email, v_phone, r.user_id
      FROM profiles p WHERE p.id = r.user_id;
    END IF;
    DELETE FROM group_roles WHERE group_id = r.group_id AND user_id = r.user_id;
    DELETE FROM group_members WHERE group_id = r.group_id AND user_id = r.user_id;
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.retire_friend_roles() FROM public, anon, authenticated;
SELECT public.retire_friend_roles();