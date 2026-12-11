CREATE INDEX conversations_friend_user_idx ON public.conversations(friend_user_id);
CREATE INDEX handoffs_friend_contact_idx ON public.handoffs(friend_contact_id);
CREATE OR REPLACE FUNCTION public.holder_friend_thread_for(p_user uuid,p_offer_id uuid,p_friend_user_id uuid,p_before timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cv uuid; o offers%ROWTYPE; result jsonb; last_read timestamptz; is_muted boolean;
BEGIN
 IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 SELECT * INTO o FROM offers WHERE id=p_offer_id;
 IF NOT FOUND OR o.holder_id<>p_user THEN RAISE EXCEPTION 'Only the holder can open this thread'; END IF;
 cv:=ensure_friend_conversation(p_offer_id,p_friend_user_id);
 INSERT INTO chat_settings(conversation_id,user_id,last_read_at) VALUES(cv,p_user,'epoch') ON CONFLICT DO NOTHING;
 SELECT last_read_at,muted INTO last_read,is_muted FROM chat_settings WHERE conversation_id=cv AND user_id=p_user;
 SELECT jsonb_build_object('conversation_id',cv,'offer_id',o.id,'group_name',g.name,'holder',jsonb_build_object('user_id',p.id,'full_name',coalesce(nullif(trim(p.first_name||' '||p.last_name),''),p.display_name),'avatar_url',p.avatar_url,'avatar_path',p.avatar_path),
 'friend',jsonb_build_object('user_id',f.id,'full_name',coalesce(nullif(trim(f.first_name||' '||f.last_name),''),f.display_name),'avatar_url',f.avatar_url,'avatar_path',f.avatar_path),
 'messages',coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'sender_id',m.sender_id,'kind',m.kind,'body',m.body,'created_at',m.created_at) ORDER BY m.created_at DESC,m.id DESC) FROM(SELECT * FROM chat_messages WHERE conversation_id=cv AND(p_before IS NULL OR created_at<p_before) ORDER BY created_at DESC,id DESC LIMIT 30)m),'[]'::jsonb),
 'has_older',(SELECT count(*)>30 FROM chat_messages WHERE conversation_id=cv AND(p_before IS NULL OR created_at<p_before)),
 'muted',is_muted,'unread',CASE WHEN is_muted THEN 0 ELSE(SELECT count(*) FROM chat_messages WHERE conversation_id=cv AND sender_id IS DISTINCT FROM p_user AND created_at>last_read) END,
 'blocked_by_me',EXISTS(SELECT 1 FROM user_blocks WHERE blocker_id=p_user AND blocked_id=p_friend_user_id),'blocked_by_them',EXISTS(SELECT 1 FROM user_blocks WHERE blocker_id=p_friend_user_id AND blocked_id=p_user)) INTO result FROM groups g JOIN profiles p ON p.id=o.holder_id JOIN profiles f ON f.id=p_friend_user_id WHERE g.id=o.group_id;
 IF p_before IS NULL THEN UPDATE chat_settings SET last_read_at=now() WHERE conversation_id=cv AND user_id=p_user; END IF;
 RETURN result;
END $$;
DO $$ DECLARE s text; BEGIN SELECT pg_get_functiondef('public.holder_award_friend_for(uuid,uuid,uuid)'::regprocedure) INTO s; s:=replace(s,'WHEN game_at-now()<=interval ''48 hours'' THEN 2 ',''); EXECUTE s; END $$;
CREATE OR REPLACE FUNCTION public.broadcast_chat_hint() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE recipient uuid;
BEGIN
 FOR recipient IN WITH c AS(SELECT * FROM public.conversations WHERE id=NEW.conversation_id), eligible AS(
 SELECT r.user_id FROM c JOIN public.group_roles r ON r.group_id=c.group_id WHERE c.kind='group' AND r.role IN('owner','admin','member')
 UNION SELECT o.holder_id FROM c JOIN public.offers o ON o.id=c.offer_id WHERE c.kind IN('offer','friend')
 UNION SELECT c.friend_user_id FROM c WHERE c.kind='friend'
 UNION SELECT r.user_id FROM c JOIN public.offers o ON o.id=c.offer_id JOIN public.group_roles r ON r.group_id=o.group_id WHERE c.kind='offer' AND r.role IN('owner','admin')
 UNION SELECT u.user_id FROM c JOIN public.offers o ON o.id=c.offer_id JOIN public.offer_tiers t ON t.offer_id=o.id CROSS JOIN LATERAL unnest(t.user_ids) u(user_id) WHERE c.kind='offer' AND t.idx<=o.current_tier
 UNION SELECT h.buyer_id FROM c JOIN public.handoffs h ON h.offer_id=c.offer_id WHERE c.kind='offer' AND NOT h.given_to_friend
 UNION SELECT u.user_id FROM c JOIN public.handoffs h ON h.id=c.handoff_id CROSS JOIN LATERAL(VALUES(h.buyer_id),(h.seller_id)) u(user_id) WHERE c.kind='direct' AND NOT h.given_to_friend
 UNION SELECT p.user_id FROM c JOIN public.conversation_participants p ON p.conversation_id=c.id WHERE(c.kind='custom' OR(c.kind='direct' AND c.handoff_id IS NULL)) AND EXISTS(SELECT 1 FROM public.group_roles r WHERE r.group_id=c.group_id AND r.user_id=p.user_id AND r.role IN('owner','admin','member')))
 SELECT e.user_id FROM eligible e WHERE e.user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM c JOIN public.user_blocks b ON(b.blocker_id=NEW.sender_id AND b.blocked_id=e.user_id) OR(b.blocked_id=NEW.sender_id AND b.blocker_id=e.user_id) WHERE c.kind IN('direct','friend') AND NEW.sender_id IS NOT NULL)
 LOOP BEGIN PERFORM realtime.send('{}'::jsonb,'chat_changed','chat:user:'||recipient::text,true); EXCEPTION WHEN OTHERS THEN RAISE WARNING 'Chat refresh hint unavailable'; END; END LOOP; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.holder_friend_thread_for(uuid,uuid,uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.holder_friend_thread_for(uuid,uuid,uuid,timestamptz) TO service_role;