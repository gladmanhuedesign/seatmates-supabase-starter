ALTER TABLE public.offer_contact_invites ADD COLUMN friend_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.offer_contact_invites ALTER COLUMN contact_id DROP NOT NULL;
ALTER TABLE public.offer_contact_invites DROP CONSTRAINT offer_contact_invites_contact_id_fkey;
ALTER TABLE public.offer_contact_invites ADD CONSTRAINT offer_contact_invites_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.circle_contacts(id) ON DELETE SET NULL;
UPDATE public.offer_contact_invites i SET friend_user_id=c.user_id FROM public.circle_contacts c WHERE c.id=i.contact_id AND c.user_id IS NOT NULL;
CREATE INDEX offer_contact_invites_friend_idx ON public.offer_contact_invites(friend_user_id) WHERE friend_user_id IS NOT NULL;
COMMENT ON COLUMN public.offer_contact_invites.friend_user_id IS 'Linked account of the contact when invited/linked; kept after the contact is removed so finished history stays visible to that Friend.';

CREATE OR REPLACE FUNCTION public.invite_set_friend() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.contact_id IS NOT NULL THEN SELECT user_id INTO NEW.friend_user_id FROM circle_contacts WHERE id=NEW.contact_id; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER invite_set_friend BEFORE INSERT ON public.offer_contact_invites FOR EACH ROW EXECUTE FUNCTION public.invite_set_friend();

CREATE OR REPLACE FUNCTION public.contact_sync_invites() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE offer_contact_invites SET friend_user_id=NEW.user_id WHERE contact_id=NEW.id;
 RETURN NEW;
END $$;
CREATE TRIGGER contact_sync_invites AFTER UPDATE ON public.circle_contacts FOR EACH ROW WHEN (OLD.user_id IS DISTINCT FROM NEW.user_id) EXECUTE FUNCTION public.contact_sync_invites();

-- The one claim/pass writer for an invitation: used by the /claim link (server, admin) and friend_claim/friend_pass.
CREATE OR REPLACE FUNCTION public.contact_invite_respond(p_invite_id uuid, p_answer text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE i offer_contact_invites%ROWTYPE; o offers%ROWTYPE; g team_games%ROWTYPE; c circle_contacts%ROWTYPE; conv uuid; nm text; nid uuid;
BEGIN
 IF p_answer NOT IN ('claim','pass') THEN RAISE EXCEPTION 'Unknown answer'; END IF;
 SELECT * INTO i FROM offer_contact_invites WHERE id=p_invite_id FOR UPDATE;
 IF NOT FOUND OR i.contact_id IS NULL THEN RAISE EXCEPTION 'This link isn''t valid anymore'; END IF;
 SELECT * INTO o FROM offers WHERE id=i.offer_id;
 SELECT * INTO c FROM circle_contacts WHERE id=i.contact_id;
 SELECT * INTO g FROM team_games WHERE id=o.team_game_id;
 IF EXISTS(SELECT 1 FROM groups WHERE id=o.group_id AND is_demo) THEN RAISE EXCEPTION 'This link isn''t valid anymore'; END IF;
 IF o.status<>'open' THEN RAISE EXCEPTION 'Sorry, this game isn''t available anymore'; END IF;
 IF g.starts_at<=now() THEN RAISE EXCEPTION 'This game has already started'; END IF;
 IF i.claimed_at IS NOT NULL THEN RETURN jsonb_build_object('answer','claimed','newly',false); END IF;
 IF i.passed_at IS NOT NULL THEN RETURN jsonb_build_object('answer','passed','newly',false); END IF;
 IF p_answer='pass' THEN
  UPDATE offer_contact_invites SET passed_at=now() WHERE id=i.id;
  RETURN jsonb_build_object('answer','passed','newly',true);
 END IF;
 UPDATE offer_contact_invites SET claimed_at=now() WHERE id=i.id;
 nm := c.first_name||' '||c.last_name;
 INSERT INTO notifications(user_id,group_id,kind,title,body,link)
 VALUES(o.holder_id,o.group_id,'offer',nm||' wants your game',
  nm||' claimed seat'||CASE WHEN cardinality(o.seats)=1 THEN '' ELSE 's' END||' '||array_to_string(o.seats,', ')||' vs '||coalesce(g.opponent_name,'your game')||'. Reach them at '||concat_ws(' · ',nullif(c.phone,''),nullif(c.email,''))||'.',
  '/offer/'||o.id) RETURNING id INTO nid;
 BEGIN
  SELECT id INTO conv FROM conversations WHERE kind='offer' AND offer_id=o.id;
  IF conv IS NULL THEN
   INSERT INTO conversations(group_id,kind,offer_id) VALUES(o.group_id,'offer',o.id) ON CONFLICT DO NOTHING RETURNING id INTO conv;
   IF conv IS NULL THEN SELECT id INTO conv FROM conversations WHERE kind='offer' AND offer_id=o.id; END IF;
  END IF;
  INSERT INTO chat_messages(conversation_id,sender_id,kind,body,metadata) VALUES(conv,NULL,'system',
   CASE WHEN c.user_id IS NULL THEN nm||' (no Rowbird account) claimed this game through a link.' ELSE nm||' claimed this game on Rowbird.' END,'{}'::jsonb);
 EXCEPTION WHEN OTHERS THEN RAISE WARNING 'Offer chat update unavailable';
 END;
 RETURN jsonb_build_object('answer','claimed','newly',true,'notification_id',nid);
END $$;

-- Offers visible to a Friend, with only the allowed fields. Internal.
CREATE OR REPLACE FUNCTION public.friend_offer_items(p_user uuid)
RETURNS TABLE(offer_id uuid, list text, starts_at timestamptz, item jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH mine AS (
  SELECT i.offer_id, bool_or(i.contact_id IS NOT NULL) AS live, max(i.claimed_at) AS claimed_at, max(i.passed_at) AS passed_at
  FROM offer_contact_invites i WHERE i.friend_user_id=p_user GROUP BY i.offer_id
 ), x AS (
  SELECT o.id, o.status, o.seats, o.price_cents, o.note, m.live, m.claimed_at, m.passed_at,
   tg.starts_at AS game_at, tg.opponent_name, tg.opponent_logo, t.name AS team_name, gr.name AS group_name,
   pk.section, pk.row_label, pk.extras, p.first_name, p.last_name, p.display_name, p.avatar_url, p.avatar_path,
   (o.status='open' AND tg.starts_at>now()) AS open_now
  FROM mine m JOIN offers o ON o.id=m.offer_id
  JOIN groups gr ON gr.id=o.group_id AND NOT gr.is_demo
  JOIN team_games tg ON tg.id=o.team_game_id JOIN teams t ON t.id=tg.team_id
  LEFT JOIN packages pk ON pk.group_id=o.group_id LEFT JOIN profiles p ON p.id=o.holder_id
 )
 SELECT x.id,
  CASE WHEN x.open_now AND x.live AND x.passed_at IS NULL THEN 'offers_for_you' ELSE 'past' END,
  x.game_at,
  jsonb_build_object(
   'offer_id', x.id,
   'status', CASE WHEN x.open_now THEN CASE WHEN x.claimed_at IS NOT NULL THEN 'claimed' WHEN x.passed_at IS NOT NULL THEN 'passed' ELSE 'open' END
                  WHEN x.status IN ('withdrawn','kept','selling') THEN 'withdrawn'
                  WHEN x.status='open' THEN 'expired' ELSE 'closed' END,
   'my_answer', CASE WHEN x.claimed_at IS NOT NULL THEN 'claimed' WHEN x.passed_at IS NOT NULL THEN 'passed' END,
   'can_respond', x.open_now AND x.live AND x.claimed_at IS NULL AND x.passed_at IS NULL,
   'game', jsonb_build_object('team', x.team_name, 'opponent', x.opponent_name, 'opponent_logo', x.opponent_logo, 'starts_at', x.game_at,
      'venue', (SELECT sp.venue FROM stadium_photos sp WHERE sp.team_name=x.team_name AND coalesce(sp.venue,'')<>'' ORDER BY (sp.view_type='exterior') DESC LIMIT 1)),
   'seat_package', jsonb_build_object('section', x.section, 'row', x.row_label, 'extras', x.extras),
   'seats', to_jsonb(x.seats),
   'price_cents', x.price_cents,
   'note', x.note,
   'group_name', x.group_name,
   'offered_by', jsonb_build_object('full_name', coalesce(nullif(trim(coalesce(x.first_name,'')||' '||coalesce(x.last_name,'')),''), nullif(x.display_name,''), 'A Rowbird member'),
      'avatar_url', x.avatar_url, 'avatar_path', x.avatar_path))
 FROM x WHERE x.live OR NOT x.open_now
$$;

CREATE OR REPLACE FUNCTION public.friend_home() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE me uuid := auth.uid();
BEGIN
 IF me IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 RETURN jsonb_build_object(
  'offers_for_you', coalesce((SELECT jsonb_agg(f.item ORDER BY f.starts_at) FROM friend_offer_items(me) f WHERE f.list='offers_for_you'),'[]'::jsonb),
  'your_games', '[]'::jsonb,
  'past', coalesce((SELECT jsonb_agg(f.item ORDER BY f.starts_at DESC) FROM friend_offer_items(me) f WHERE f.list='past'),'[]'::jsonb),
  'unread_notifications', (SELECT count(*) FROM notifications n WHERE n.user_id=me AND n.read_at IS NULL));
END $$;

CREATE OR REPLACE FUNCTION public.friend_offer(p_offer_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE me uuid := auth.uid(); r jsonb;
BEGIN
 IF me IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 SELECT f.item INTO r FROM friend_offer_items(me) f WHERE f.offer_id=p_offer_id;
 IF r IS NULL THEN RAISE EXCEPTION 'Offer not found' USING ERRCODE='P0002'; END IF;
 RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.friend_respond(p_offer_id uuid, p_answer text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE me uuid := auth.uid(); inv uuid;
BEGIN
 IF me IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 SELECT i.id INTO inv FROM offer_contact_invites i WHERE i.offer_id=p_offer_id AND i.friend_user_id=me AND i.contact_id IS NOT NULL
  ORDER BY (i.claimed_at IS NULL AND i.passed_at IS NULL), i.created_at LIMIT 1;
 IF inv IS NULL THEN RAISE EXCEPTION 'You weren''t invited to this offer'; END IF;
 RETURN contact_invite_respond(inv, p_answer);
END $$;

CREATE OR REPLACE FUNCTION public.friend_claim(p_offer_id uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.friend_respond(p_offer_id,'claim') $$;
CREATE OR REPLACE FUNCTION public.friend_pass(p_offer_id uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.friend_respond(p_offer_id,'pass') $$;

CREATE OR REPLACE FUNCTION public.friend_notifications(p_before timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE me uuid := auth.uid();
BEGIN
 IF me IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'title',n.title,'body',n.body,'link',n.link,'read_at',n.read_at,'created_at',n.created_at) ORDER BY n.created_at DESC)
  FROM (SELECT * FROM notifications WHERE user_id=me AND (p_before IS NULL OR created_at<p_before) ORDER BY created_at DESC LIMIT 30) n),'[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.friend_mark_read(p_ids uuid[]) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE me uuid := auth.uid(); n integer;
BEGIN
 IF me IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 UPDATE notifications SET read_at=now() WHERE user_id=me AND read_at IS NULL AND id=ANY(coalesce(p_ids,'{}'));
 GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $$;

REVOKE ALL ON FUNCTION public.invite_set_friend() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.contact_sync_invites() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.contact_invite_respond(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contact_invite_respond(uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.friend_offer_items(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friend_respond(uuid,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friend_home() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_offer(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_claim(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_pass(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_notifications(timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_mark_read(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.friend_home() TO authenticated;
GRANT EXECUTE ON FUNCTION public.friend_offer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.friend_claim(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.friend_pass(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.friend_notifications(timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.friend_mark_read(uuid[]) TO authenticated;