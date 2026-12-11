-- Rolled-back check for retire_friend_roles(). Raises 'ok' at the end so nothing persists.
DO $$
DECLARE g uuid; owner uuid; ryan uuid := '5a58a1c1-5290-4a9a-95d0-08fa04471239'; chris uuid := 'c8cdebd0-b7bb-4466-83b2-d01cc47b7a43'; n int;
BEGIN
  SELECT c.group_id, c.owner_user_id INTO g, owner FROM circle_contacts c WHERE c.user_id = ryan LIMIT 1;
  DELETE FROM circle_contacts WHERE user_id = ryan AND group_id = g;
  INSERT INTO group_members (group_id, user_id, share_weight, dues_cents, color) VALUES (g, ryan, 0, 0, 0), (g, chris, 0, 0, 0);
  INSERT INTO group_roles (group_id, user_id, role) VALUES (g, ryan, 'friend'), (g, chris, 'friend'), (g, chris, 'member');
  n := retire_friend_roles();
  IF n <> 1 THEN RAISE EXCEPTION 'converted %', n; END IF;
  IF EXISTS (SELECT 1 FROM group_roles WHERE role = 'friend') THEN RAISE EXCEPTION 'friend rows left'; END IF;
  IF NOT EXISTS (SELECT 1 FROM circle_contacts WHERE group_id = g AND owner_user_id = owner AND user_id = ryan) THEN RAISE EXCEPTION 'no contact'; END IF;
  IF EXISTS (SELECT 1 FROM group_members WHERE group_id = g AND user_id = ryan) THEN RAISE EXCEPTION 'member left'; END IF;
  IF NOT EXISTS (SELECT 1 FROM group_roles WHERE group_id = g AND user_id = chris AND role = 'member') THEN RAISE EXCEPTION 'mixed lost member'; END IF;
  IF retire_friend_roles() <> 0 OR (SELECT count(*) FROM circle_contacts WHERE user_id = ryan AND group_id = g) <> 1 THEN RAISE EXCEPTION 'not idempotent'; END IF;
  RAISE EXCEPTION 'ok';
END $$;
