CREATE OR REPLACE FUNCTION public.friend_home_for(p_user uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 RETURN jsonb_build_object(
  'offers_for_you', coalesce((SELECT jsonb_agg(f.item ORDER BY f.starts_at) FROM friend_offer_items(p_user) f WHERE f.list='offers_for_you'),'[]'::jsonb),
  'your_games', '[]'::jsonb,
  'past', coalesce((SELECT jsonb_agg(f.item ORDER BY f.starts_at DESC) FROM friend_offer_items(p_user) f WHERE f.list='past'),'[]'::jsonb),
  'unread_notifications', (SELECT count(*) FROM notifications n WHERE n.user_id=p_user AND n.read_at IS NULL));
END $$;
CREATE OR REPLACE FUNCTION public.friend_home() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.friend_home_for(auth.uid()) $$;

CREATE OR REPLACE FUNCTION public.friend_offer_for(p_user uuid, p_offer_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb;
BEGIN
 IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 SELECT f.item INTO r FROM friend_offer_items(p_user) f WHERE f.offer_id=p_offer_id;
 IF r IS NULL THEN RAISE EXCEPTION 'Offer not found' USING ERRCODE='P0002'; END IF;
 RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.friend_offer(p_offer_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.friend_offer_for(auth.uid(), p_offer_id) $$;

CREATE OR REPLACE FUNCTION public.friend_respond_for(p_user uuid, p_offer_id uuid, p_answer text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE inv uuid;
BEGIN
 IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 SELECT i.id INTO inv FROM offer_contact_invites i WHERE i.offer_id=p_offer_id AND i.friend_user_id=p_user AND i.contact_id IS NOT NULL
  ORDER BY (i.claimed_at IS NULL AND i.passed_at IS NULL), i.created_at LIMIT 1;
 IF inv IS NULL THEN RAISE EXCEPTION 'You weren''t invited to this offer'; END IF;
 RETURN contact_invite_respond(inv, p_answer);
END $$;
CREATE OR REPLACE FUNCTION public.friend_respond(p_offer_id uuid, p_answer text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.friend_respond_for(auth.uid(), p_offer_id, p_answer) $$;

CREATE OR REPLACE FUNCTION public.friend_notifications_for(p_user uuid, p_before timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'title',n.title,'body',n.body,'link',n.link,'read_at',n.read_at,'created_at',n.created_at) ORDER BY n.created_at DESC)
  FROM (SELECT * FROM notifications WHERE user_id=p_user AND (p_before IS NULL OR created_at<p_before) ORDER BY created_at DESC LIMIT 30) n),'[]'::jsonb);
END $$;
CREATE OR REPLACE FUNCTION public.friend_notifications(p_before timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.friend_notifications_for(auth.uid(), p_before) $$;

CREATE OR REPLACE FUNCTION public.friend_mark_read_for(p_user uuid, p_ids uuid[]) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n integer;
BEGIN
 IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 UPDATE notifications SET read_at=now() WHERE user_id=p_user AND read_at IS NULL AND id=ANY(coalesce(p_ids,'{}'));
 GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $$;
CREATE OR REPLACE FUNCTION public.friend_mark_read(p_ids uuid[]) RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.friend_mark_read_for(auth.uid(), p_ids) $$;

CREATE OR REPLACE FUNCTION public.friend_is_linked_for(p_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT p_user IS NOT NULL AND EXISTS(SELECT 1 FROM circle_contacts WHERE user_id=p_user)
$$;

REVOKE ALL ON FUNCTION public.friend_home_for(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friend_offer_for(uuid,uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friend_respond_for(uuid,uuid,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friend_notifications_for(uuid,timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friend_mark_read_for(uuid,uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friend_is_linked_for(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.friend_home_for(uuid), public.friend_offer_for(uuid,uuid), public.friend_respond_for(uuid,uuid,text), public.friend_notifications_for(uuid,timestamptz), public.friend_mark_read_for(uuid,uuid[]), public.friend_is_linked_for(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.friend_home() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_offer(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_respond(uuid,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.friend_notifications(timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_mark_read(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.friend_home(), public.friend_offer(uuid), public.friend_notifications(timestamptz), public.friend_mark_read(uuid[]) TO authenticated;