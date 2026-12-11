ALTER TABLE public.handoffs ALTER COLUMN buyer_id DROP NOT NULL;
ALTER TABLE public.handoffs ADD COLUMN given_to_friend boolean NOT NULL DEFAULT false, ADD COLUMN friend_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL, ADD COLUMN friend_contact_id uuid REFERENCES public.circle_contacts(id) ON DELETE SET NULL, ADD COLUMN friend_name text, ADD COLUMN payment_reminded_at timestamptz;
CREATE INDEX handoffs_friend_idx ON public.handoffs(friend_user_id) WHERE given_to_friend;
ALTER TABLE public.conversations ADD COLUMN friend_user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.conversations DROP CONSTRAINT conversations_kind_check, DROP CONSTRAINT conversations_offer_kind_check;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_kind_check CHECK(kind IN ('group','offer','direct','custom','friend'));
ALTER TABLE public.conversations ADD CONSTRAINT conversations_offer_kind_check CHECK((kind IN ('offer','friend') AND offer_id IS NOT NULL AND handoff_id IS NULL) OR (kind NOT IN ('offer','friend') AND offer_id IS NULL));
ALTER TABLE public.conversations ADD CONSTRAINT conversations_friend_kind_check CHECK((kind='friend' AND friend_user_id IS NOT NULL) OR (kind<>'friend' AND friend_user_id IS NULL));
CREATE UNIQUE INDEX conversations_friend_unique ON public.conversations(offer_id,friend_user_id) WHERE kind='friend';

CREATE OR REPLACE FUNCTION public.ensure_friend_conversation(p_offer uuid,p_friend uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c uuid; o offers%ROWTYPE;
BEGIN
 SELECT * INTO o FROM offers WHERE id=p_offer;
 IF NOT FOUND OR p_friend IS NULL OR p_friend=o.holder_id OR EXISTS(SELECT 1 FROM groups WHERE id=o.group_id AND is_demo) THEN RAISE EXCEPTION 'Thread not found'; END IF;
 IF NOT EXISTS(SELECT 1 FROM offer_contact_invites WHERE offer_id=p_offer AND friend_user_id=p_friend AND contact_id IS NOT NULL) AND NOT EXISTS(SELECT 1 FROM handoffs WHERE offer_id=p_offer AND given_to_friend AND friend_user_id=p_friend) THEN RAISE EXCEPTION 'Thread not found'; END IF;
 INSERT INTO conversations(group_id,kind,offer_id,friend_user_id) VALUES(o.group_id,'friend',o.id,p_friend) ON CONFLICT DO NOTHING;
 SELECT id INTO c FROM conversations WHERE kind='friend' AND offer_id=p_offer AND friend_user_id=p_friend;
 RETURN c;
END $$;

CREATE OR REPLACE FUNCTION public.circle_event(p_user uuid,p_group uuid,p_kind text,p_title text,p_body text,p_link text,p_key text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 INSERT INTO notifications(user_id,group_id,kind,title,body,link,event_key) SELECT p_user,p_group,p_kind,p_title,p_body,p_link,p_key WHERE p_user IS NOT NULL ON CONFLICT DO NOTHING;
$$;

CREATE OR REPLACE FUNCTION public.contact_invite_respond(p_invite_id uuid,p_answer text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
 IF p_answer='pass' THEN UPDATE offer_contact_invites SET passed_at=now() WHERE id=i.id; RETURN jsonb_build_object('answer','passed','newly',true); END IF;
 UPDATE offer_contact_invites SET claimed_at=now() WHERE id=i.id;
 IF i.friend_user_id IS NOT NULL THEN INSERT INTO claims(offer_id,user_id) VALUES(o.id,i.friend_user_id) ON CONFLICT DO NOTHING; END IF;
 nm:=c.first_name||' '||c.last_name;
 INSERT INTO notifications(user_id,group_id,kind,title,body,link,event_key) VALUES(o.holder_id,o.group_id,'offer',nm||' wants your game',nm||' (friend) claimed seats '||array_to_string(o.seats,', ')||' vs '||g.opponent_name||'.','/offer/'||o.id,'circle-claim:'||i.id) ON CONFLICT DO NOTHING RETURNING id INTO nid;
 IF i.friend_user_id IS NOT NULL THEN
  conv:=ensure_friend_conversation(o.id,i.friend_user_id);
  INSERT INTO chat_messages(conversation_id,kind,body) VALUES(conv,'system',nm||' claimed this game.');
 END IF;
 RETURN jsonb_build_object('answer','claimed','newly',true,'notification_id',nid);
END $$;

CREATE OR REPLACE FUNCTION public.holder_award_friend_for(p_user uuid,p_offer_id uuid,p_contact_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o offers%ROWTYPE; i offer_contact_invites%ROWTYPE; c circle_contacts%ROWTYPE; h handoffs%ROWTYPE; g groups%ROWTYPE; game_at timestamptz; hrs numeric;
BEGIN
 IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 SELECT * INTO o FROM offers WHERE id=p_offer_id FOR UPDATE;
 IF NOT FOUND OR o.holder_id<>p_user THEN RAISE EXCEPTION 'Only the holder can give to a friend'; END IF;
 IF NOT EXISTS(SELECT 1 FROM group_roles WHERE group_id=o.group_id AND user_id=p_user AND role IN('owner','admin','member')) THEN RAISE EXCEPTION 'You''re not in this group'; END IF;
 SELECT * INTO g FROM groups WHERE id=o.group_id;
 IF g.is_demo THEN RAISE EXCEPTION 'Demo groups cannot give to contacts'; END IF;
 SELECT * INTO i FROM offer_contact_invites WHERE offer_id=o.id AND contact_id=p_contact_id AND claimed_at IS NOT NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'That friend hasn''t asked for this game'; END IF;
 SELECT * INTO c FROM circle_contacts WHERE id=i.contact_id;
 IF c.user_id=o.holder_id THEN RAISE EXCEPTION 'You cannot give to yourself'; END IF;
 SELECT * INTO h FROM handoffs WHERE offer_id=o.id AND given_to_friend AND friend_contact_id=p_contact_id AND status<>'lapsed' ORDER BY created_at DESC LIMIT 1;
 IF FOUND THEN RETURN jsonb_build_object('handoff_id',h.id,'status',h.status); END IF;
 IF o.status<>'open' THEN RAISE EXCEPTION 'This offer isn''t open'; END IF;
 SELECT starts_at INTO game_at FROM team_games WHERE id=o.team_game_id;
 IF game_at<=now() THEN RAISE EXCEPTION 'This game has already started'; END IF;
 hrs:=least(g.payment_hours,CASE WHEN game_at-now()<=interval '24 hours' THEN 1 WHEN game_at-now()<=interval '48 hours' THEN 2 ELSE g.payment_hours END);
 INSERT INTO handoffs(offer_id,group_id,buyer_id,seller_id,sender_id,amount_cents,status,pay_deadline,given_to_friend,friend_user_id,friend_contact_id,friend_name)
 VALUES(o.id,o.group_id,i.friend_user_id,o.holder_id,o.holder_id,o.price_cents,CASE WHEN o.price_cents>0 THEN 'awaiting_payment' ELSE 'awaiting_transfer' END,CASE WHEN o.price_cents>0 THEN now()+make_interval(secs=>(hrs*3600)::int) END,true,i.friend_user_id,c.id,c.first_name||' '||c.last_name) RETURNING * INTO h;
 UPDATE offers SET status='awarded',tier_deadline=NULL WHERE id=o.id;
 RETURN jsonb_build_object('handoff_id',h.id,'status',h.status);
END $$;
CREATE OR REPLACE FUNCTION public.holder_award_friend(p_offer_id uuid,p_contact_id uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT holder_award_friend_for(auth.uid(),p_offer_id,p_contact_id) $$;

CREATE OR REPLACE FUNCTION public.circle_handoff_step_for(p_user uuid,p_handoff_id uuid,p_action text,p_app text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE h handoffs%ROWTYPE; next_status text;
BEGIN
 IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 SELECT * INTO h FROM handoffs WHERE id=p_handoff_id FOR UPDATE;
 IF NOT FOUND OR NOT h.given_to_friend THEN RAISE EXCEPTION 'Handoff not found'; END IF;
 IF p_action IN('mark_paid','received') THEN
  IF h.friend_user_id IS DISTINCT FROM p_user THEN RAISE EXCEPTION 'This step isn''t yours'; END IF;
 ELSIF h.seller_id<>p_user OR NOT EXISTS(SELECT 1 FROM group_roles WHERE group_id=h.group_id AND user_id=p_user AND role IN('owner','admin','member')) THEN RAISE EXCEPTION 'Only the holder can do that'; END IF;
 IF h.status='lapsed' OR (h.status='awaiting_payment' AND h.pay_deadline<=now()) THEN RAISE EXCEPTION 'The payment time ran out'; END IF;
 IF p_action IN('mark_paid','record_paid') THEN
  IF p_action='record_paid' AND h.friend_user_id IS NOT NULL THEN RAISE EXCEPTION 'The friend must mark their own payment'; END IF;
  IF p_app IS NULL OR p_app NOT IN('Venmo','Cash App','Zelle','PayPal','Apple Cash','Other') THEN RAISE EXCEPTION 'Choose a payment app'; END IF;
  IF h.status IN('payment_sent','awaiting_transfer','transferred','complete') THEN RETURN jsonb_build_object('status',h.status); END IF;
  IF h.status<>'awaiting_payment' THEN RAISE EXCEPTION 'That step isn''t available now'; END IF;
  UPDATE handoffs SET status='payment_sent',paid_marked_at=now(),app_used=p_app,pay_deadline=NULL WHERE id=h.id;
 ELSIF p_action='confirm_paid' THEN
  IF h.status IN('awaiting_transfer','transferred','complete') THEN RETURN jsonb_build_object('status',h.status); END IF;
  IF h.status<>'payment_sent' THEN RAISE EXCEPTION 'Wait for payment to be marked sent'; END IF;
  UPDATE handoffs SET status='awaiting_transfer',confirmed_at=now(),payment_disputed=false WHERE id=h.id;
 ELSIF p_action='deny_paid' THEN
  IF h.status<>'payment_sent' THEN RAISE EXCEPTION 'That step isn''t available now'; END IF;
  UPDATE handoffs SET status='awaiting_payment',paid_marked_at=NULL,payment_disputed=true,pay_deadline=now()+interval '1 hour',payment_reminded_at=NULL WHERE id=h.id;
 ELSIF p_action='tickets_sent' THEN
  IF h.status IN('transferred','complete') THEN RETURN jsonb_build_object('status',h.status); END IF;
  IF h.status<>'awaiting_transfer' THEN RAISE EXCEPTION 'Confirm payment before sending tickets'; END IF;
  UPDATE handoffs SET status='transferred',transferred_at=now() WHERE id=h.id;
 ELSIF p_action IN('received','record_received') THEN
  IF p_action='record_received' AND h.friend_user_id IS NOT NULL THEN RAISE EXCEPTION 'The friend must confirm their own tickets'; END IF;
  IF h.status='complete' THEN RETURN jsonb_build_object('status',h.status); END IF;
  IF h.status<>'transferred' THEN RAISE EXCEPTION 'Wait for the tickets to be sent'; END IF;
  UPDATE handoffs SET status='complete',accepted_at=now() WHERE id=h.id;
  UPDATE offers SET status='completed' WHERE id=h.offer_id;
 ELSE RAISE EXCEPTION 'Unknown step'; END IF;
 SELECT status INTO next_status FROM handoffs WHERE id=h.id;
 RETURN jsonb_build_object('status',next_status);
END $$;
CREATE OR REPLACE FUNCTION public.friend_mark_paid_for(p_user uuid,p_handoff_id uuid,p_app text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT circle_handoff_step_for(p_user,p_handoff_id,'mark_paid',p_app) $$;
CREATE OR REPLACE FUNCTION public.friend_mark_paid(p_handoff_id uuid,p_app text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT friend_mark_paid_for(auth.uid(),p_handoff_id,p_app) $$;
CREATE OR REPLACE FUNCTION public.friend_confirm_received_for(p_user uuid,p_handoff_id uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT circle_handoff_step_for(p_user,p_handoff_id,'received') $$;
CREATE OR REPLACE FUNCTION public.friend_confirm_received(p_handoff_id uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT friend_confirm_received_for(auth.uid(),p_handoff_id) $$;
CREATE OR REPLACE FUNCTION public.holder_friend_step_for(p_user uuid,p_handoff_id uuid,p_action text,p_app text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF p_action NOT IN('record_paid','confirm_paid','deny_paid','tickets_sent','record_received') THEN RAISE EXCEPTION 'Unknown holder step'; END IF; RETURN circle_handoff_step_for(p_user,p_handoff_id,p_action,p_app); END $$;
CREATE OR REPLACE FUNCTION public.holder_friend_step(p_handoff_id uuid,p_action text,p_app text DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT holder_friend_step_for(auth.uid(),p_handoff_id,p_action,p_app) $$;

CREATE OR REPLACE FUNCTION public.circle_handoff_events() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o offers%ROWTYPE; title text; msg text; cv uuid; recipient uuid; other record;
BEGIN
 IF NOT NEW.given_to_friend OR (TG_OP='UPDATE' AND NEW.status=OLD.status) THEN RETURN NEW; END IF;
 SELECT * INTO o FROM offers WHERE id=NEW.offer_id;
 title:=CASE NEW.status WHEN 'awaiting_payment' THEN 'You got the game' WHEN 'payment_sent' THEN 'Payment marked sent' WHEN 'awaiting_transfer' THEN CASE WHEN TG_OP='INSERT' THEN 'You got the game' ELSE 'Payment confirmed' END WHEN 'transferred' THEN 'Tickets sent' WHEN 'complete' THEN 'Tickets received' ELSE 'Payment time ran out' END;
 msg:=CASE NEW.status WHEN 'awaiting_payment' THEN 'Pay the holder before the deadline to get your tickets.' WHEN 'payment_sent' THEN NEW.friend_name||' marked payment sent.' WHEN 'awaiting_transfer' THEN 'Tickets are on the way. The holder can send them now.' WHEN 'transferred' THEN 'Accept the tickets, then confirm they arrived.' WHEN 'complete' THEN 'This handoff is complete.' ELSE 'This award lapsed. The game is available again.' END;
 recipient:=CASE WHEN NEW.status IN('payment_sent','complete') THEN NEW.seller_id ELSE NEW.friend_user_id END;
 PERFORM circle_event(recipient,NEW.group_id,'handoff',title,msg,CASE WHEN recipient=NEW.seller_id THEN '/offer/' ELSE '/friend/offer/' END||NEW.offer_id,'circle-handoff:'||NEW.id||':'||NEW.status||':'||coalesce(NEW.paid_marked_at::text,'initial'));
 IF NEW.friend_user_id IS NOT NULL THEN
  cv:=ensure_friend_conversation(NEW.offer_id,NEW.friend_user_id);
  INSERT INTO chat_messages(conversation_id,kind,body) VALUES(cv,'system',title||'. '||msg);
 END IF;
 IF TG_OP='INSERT' THEN
  FOR other IN SELECT DISTINCT friend_user_id FROM offer_contact_invites WHERE offer_id=NEW.offer_id AND friend_user_id IS NOT NULL AND friend_user_id IS DISTINCT FROM NEW.friend_user_id AND contact_id IS NOT NULL AND passed_at IS NULL LOOP
   PERFORM circle_event(other.friend_user_id,NEW.group_id,'offer','Someone else got this game','The holder gave this game to someone else.','/friend/offer/'||NEW.offer_id,'circle-taken:'||NEW.id||':'||other.friend_user_id);
  END LOOP;
  FOR other IN SELECT user_id FROM claims WHERE offer_id=NEW.offer_id AND user_id IS DISTINCT FROM NEW.friend_user_id AND NOT EXISTS(SELECT 1 FROM offer_contact_invites WHERE offer_id=NEW.offer_id AND friend_user_id=claims.user_id) LOOP
   PERFORM circle_event(other.user_id,NEW.group_id,'offer','Someone else got this game','The holder gave this game to a friend.','/offer/'||NEW.offer_id,'circle-taken:'||NEW.id||':'||other.user_id);
  END LOOP;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER circle_handoff_events AFTER INSERT OR UPDATE ON public.handoffs FOR EACH ROW EXECUTE FUNCTION public.circle_handoff_events();

CREATE OR REPLACE FUNCTION public.circle_offer_events() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE i record;
BEGIN
 IF NEW.status IS NOT DISTINCT FROM OLD.status OR NEW.status NOT IN('withdrawn','kept','selling','expired') THEN RETURN NEW; END IF;
 FOR i IN SELECT DISTINCT friend_user_id FROM offer_contact_invites WHERE offer_id=NEW.id AND friend_user_id IS NOT NULL AND contact_id IS NOT NULL AND passed_at IS NULL LOOP
  PERFORM circle_event(i.friend_user_id,NEW.group_id,'offer',CASE WHEN NEW.status='expired' THEN 'This offer expired' ELSE 'This offer was withdrawn' END,CASE WHEN NEW.status='expired' THEN 'The game has started.' ELSE 'The holder pulled this offer back.' END,'/friend/offer/'||NEW.id,'circle-closed:'||NEW.id||':'||NEW.status||':'||i.friend_user_id);
 END LOOP; RETURN NEW;
END $$;
CREATE TRIGGER circle_offer_events AFTER UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.circle_offer_events();

CREATE OR REPLACE FUNCTION public.tick_circle_friend_events(p_now timestamptz DEFAULT now()) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE h handoffs%ROWTYPE;
BEGIN
 FOR h IN SELECT * FROM handoffs WHERE given_to_friend AND status='awaiting_payment' AND pay_deadline<=p_now FOR UPDATE SKIP LOCKED LOOP
  UPDATE handoffs SET status='lapsed' WHERE id=h.id;
  UPDATE offer_contact_invites SET claimed_at=NULL WHERE offer_id=h.offer_id AND (contact_id=h.friend_contact_id OR friend_user_id=h.friend_user_id);
  DELETE FROM claims WHERE offer_id=h.offer_id AND user_id=h.friend_user_id;
  UPDATE offers SET status='open' WHERE id=h.offer_id AND status='awarded';
 END LOOP;
 FOR h IN SELECT * FROM handoffs WHERE given_to_friend AND status='awaiting_payment' AND payment_reminded_at IS NULL AND pay_deadline>p_now AND pay_deadline<=p_now+interval '30 minutes' FOR UPDATE SKIP LOCKED LOOP
  PERFORM circle_event(h.friend_user_id,h.group_id,'handoff','Payment reminder','Pay the holder before '||h.pay_deadline::text||' to keep this game.','/friend/offer/'||h.offer_id,'circle-reminder:'||h.id||':'||h.pay_deadline);
  UPDATE handoffs SET payment_reminded_at=p_now WHERE id=h.id;
 END LOOP;
 UPDATE offers o SET status='expired',tier_deadline=NULL FROM team_games t WHERE t.id=o.team_game_id AND t.starts_at<=p_now AND o.status='open' AND EXISTS(SELECT 1 FROM offer_contact_invites i WHERE i.offer_id=o.id);
END $$;

CREATE OR REPLACE FUNCTION public.friend_offer_items(p_user uuid) RETURNS TABLE(offer_id uuid,list text,starts_at timestamptz,item jsonb) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH mine AS(SELECT i.offer_id,bool_or(i.contact_id IS NOT NULL) live,max(i.claimed_at) claimed_at,max(i.passed_at) passed_at FROM offer_contact_invites i WHERE i.friend_user_id=p_user GROUP BY i.offer_id), x AS(
 SELECT o.*,m.live,m.claimed_at,m.passed_at,tg.starts_at game_at,tg.opponent_name,tg.opponent_logo,t.name team_name,gr.name group_name,pk.section,pk.row_label,pk.extras,p.first_name,p.last_name,p.display_name,p.avatar_url,p.avatar_path,p.venmo,p.cashapp,p.paypal,p.zelle,
 h.id hid,h.status hstatus,h.amount_cents hamount,h.pay_deadline,h.app_used,h.paid_marked_at,h.confirmed_at,h.transferred_at,h.accepted_at,
 o.status='open' AND tg.starts_at>now() open_now
 FROM mine m JOIN offers o ON o.id=m.offer_id JOIN groups gr ON gr.id=o.group_id AND NOT gr.is_demo JOIN team_games tg ON tg.id=o.team_game_id JOIN teams t ON t.id=tg.team_id LEFT JOIN packages pk ON pk.group_id=o.group_id LEFT JOIN profiles p ON p.id=o.holder_id
 LEFT JOIN LATERAL(SELECT * FROM handoffs WHERE offer_id=o.id AND given_to_friend AND friend_user_id=p_user ORDER BY created_at DESC LIMIT 1) h ON true)
 SELECT x.id,CASE WHEN x.hid IS NOT NULL AND x.hstatus NOT IN('complete','lapsed') THEN 'your_games' WHEN x.open_now AND x.live AND x.passed_at IS NULL THEN 'offers_for_you' ELSE 'past' END,x.game_at,
 jsonb_build_object('offer_id',x.id,'status',CASE WHEN x.hid IS NOT NULL AND x.hstatus<>'lapsed' THEN CASE WHEN x.hstatus='complete' THEN 'completed' ELSE 'awarded' END WHEN x.open_now THEN CASE WHEN x.claimed_at IS NOT NULL THEN 'claimed' WHEN x.passed_at IS NOT NULL THEN 'passed' ELSE 'open' END WHEN x.status IN('withdrawn','kept','selling') THEN 'withdrawn' WHEN x.status IN('open','expired') THEN 'expired' ELSE 'closed' END,
 'my_answer',CASE WHEN x.claimed_at IS NOT NULL THEN 'claimed' WHEN x.passed_at IS NOT NULL THEN 'passed' END,'can_respond',x.open_now AND x.live AND x.claimed_at IS NULL AND x.passed_at IS NULL,
 'game',jsonb_build_object('team',x.team_name,'opponent',x.opponent_name,'opponent_logo',x.opponent_logo,'starts_at',x.game_at,'venue',(SELECT sp.venue FROM stadium_photos sp WHERE sp.team_name=x.team_name AND coalesce(sp.venue,'')<>'' ORDER BY(sp.view_type='exterior') DESC LIMIT 1)),
 'seat_package',jsonb_build_object('section',x.section,'row',x.row_label,'extras',x.extras),'seats',to_jsonb(x.seats),'price_cents',x.price_cents,'note',x.note,'group_name',x.group_name,
 'offered_by',jsonb_build_object('full_name',coalesce(nullif(trim(coalesce(x.first_name,'')||' '||coalesce(x.last_name,'')),''),nullif(x.display_name,''),'A Rowbird member'),'avatar_url',x.avatar_url,'avatar_path',x.avatar_path),
 'handoff',CASE WHEN x.hid IS NOT NULL THEN jsonb_build_object('id',x.hid,'status',x.hstatus,'amount_cents',x.hamount,'pay_deadline',x.pay_deadline,'app_used',x.app_used,'paid_at',x.paid_marked_at,'confirmed_at',x.confirmed_at,'tickets_sent_at',x.transferred_at,'received_at',x.accepted_at,'payment_handles',CASE WHEN x.hamount>0 AND x.hstatus NOT IN('complete','lapsed') THEN jsonb_build_object('venmo',x.venmo,'cashapp',x.cashapp,'paypal',x.paypal,'zelle',x.zelle) END) END)
 FROM x WHERE x.live OR NOT x.open_now OR x.hid IS NOT NULL;
$$;
CREATE OR REPLACE FUNCTION public.friend_home_for(p_user uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF; RETURN jsonb_build_object('offers_for_you',coalesce((SELECT jsonb_agg(item ORDER BY starts_at) FROM friend_offer_items(p_user) WHERE list='offers_for_you'),'[]'::jsonb),'your_games',coalesce((SELECT jsonb_agg(item ORDER BY starts_at) FROM friend_offer_items(p_user) WHERE list='your_games'),'[]'::jsonb),'past',coalesce((SELECT jsonb_agg(item ORDER BY starts_at DESC) FROM friend_offer_items(p_user) WHERE list='past'),'[]'::jsonb),'unread_notifications',(SELECT count(*) FROM notifications WHERE user_id=p_user AND read_at IS NULL)); END $$;

CREATE OR REPLACE FUNCTION public.friend_thread_for(p_user uuid,p_offer_id uuid,p_before timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cv uuid; o offers%ROWTYPE; result jsonb; last_read timestamptz; is_muted boolean;
BEGIN
 IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 SELECT * INTO o FROM offers WHERE id=p_offer_id;
 IF NOT FOUND OR o.holder_id=p_user THEN RAISE EXCEPTION 'Thread not found'; END IF;
 PERFORM friend_offer_for(p_user,p_offer_id);
 cv:=ensure_friend_conversation(p_offer_id,p_user);
 INSERT INTO chat_settings(conversation_id,user_id,last_read_at) VALUES(cv,p_user,'epoch') ON CONFLICT DO NOTHING;
 SELECT last_read_at,muted INTO last_read,is_muted FROM chat_settings WHERE conversation_id=cv AND user_id=p_user;
 SELECT jsonb_build_object('conversation_id',cv,'offer_id',o.id,'group_name',g.name,'holder',jsonb_build_object('user_id',p.id,'full_name',coalesce(nullif(trim(p.first_name||' '||p.last_name),''),p.display_name),'avatar_url',p.avatar_url,'avatar_path',p.avatar_path),
 'messages',coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'sender_id',m.sender_id,'kind',m.kind,'body',m.body,'created_at',m.created_at) ORDER BY m.created_at DESC,m.id DESC) FROM(SELECT * FROM chat_messages WHERE conversation_id=cv AND(p_before IS NULL OR created_at<p_before) ORDER BY created_at DESC,id DESC LIMIT 30)m),'[]'::jsonb),
 'has_older',(SELECT count(*)>30 FROM chat_messages WHERE conversation_id=cv AND(p_before IS NULL OR created_at<p_before)),
 'muted',is_muted,'unread',CASE WHEN is_muted THEN 0 ELSE(SELECT count(*) FROM chat_messages WHERE conversation_id=cv AND sender_id IS DISTINCT FROM p_user AND created_at>last_read) END,
 'blocked_by_me',EXISTS(SELECT 1 FROM user_blocks WHERE blocker_id=p_user AND blocked_id=o.holder_id),'blocked_by_them',EXISTS(SELECT 1 FROM user_blocks WHERE blocker_id=o.holder_id AND blocked_id=p_user)) INTO result FROM groups g JOIN profiles p ON p.id=o.holder_id WHERE g.id=o.group_id;
 IF p_before IS NULL THEN UPDATE chat_settings SET last_read_at=now() WHERE conversation_id=cv AND user_id=p_user; END IF;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.friend_thread(p_offer_id uuid,p_before timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT friend_thread_for(auth.uid(),p_offer_id,p_before) $$;
CREATE OR REPLACE FUNCTION public.holder_friend_thread_for(p_user uuid,p_offer_id uuid,p_friend_user_id uuid,p_before timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF p_user IS NULL OR NOT EXISTS(SELECT 1 FROM offers WHERE id=p_offer_id AND holder_id=p_user) THEN RAISE EXCEPTION 'Only the holder can open this thread'; END IF;
 result:=friend_thread_for(p_friend_user_id,p_offer_id,p_before);
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.holder_friend_thread(p_offer_id uuid,p_friend_user_id uuid,p_before timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT holder_friend_thread_for(auth.uid(),p_offer_id,p_friend_user_id,p_before) $$;

CREATE OR REPLACE FUNCTION public.circle_send_message_for(p_user uuid,p_offer_id uuid,p_friend uuid,p_body text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cv uuid; o offers%ROWTYPE; body text:=trim(p_body); mid uuid; recipient uuid;
BEGIN
 SELECT * INTO o FROM offers WHERE id=p_offer_id;
 IF p_user IS NULL OR NOT FOUND OR p_user NOT IN(o.holder_id,p_friend) THEN RAISE EXCEPTION 'Thread not found'; END IF;
 IF body IS NULL OR char_length(body) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Use 1 to 1000 characters'; END IF;
 IF EXISTS(SELECT 1 FROM user_blocks WHERE(blocker_id=p_user AND blocked_id=CASE WHEN p_user=p_friend THEN o.holder_id ELSE p_friend END) OR(blocked_id=p_user AND blocker_id=CASE WHEN p_user=p_friend THEN o.holder_id ELSE p_friend END)) THEN RAISE EXCEPTION 'You can''t send a private message to this person'; END IF;
 cv:=ensure_friend_conversation(p_offer_id,p_friend);
 INSERT INTO chat_messages(conversation_id,sender_id,kind,body) VALUES(cv,p_user,'user',body) RETURNING id INTO mid;
 INSERT INTO chat_settings(conversation_id,user_id,last_read_at) VALUES(cv,p_user,now()) ON CONFLICT(conversation_id,user_id) DO UPDATE SET last_read_at=now();
 recipient:=CASE WHEN p_user=p_friend THEN o.holder_id ELSE p_friend END;
 IF NOT EXISTS(SELECT 1 FROM chat_settings WHERE conversation_id=cv AND user_id=recipient AND muted) THEN PERFORM circle_event(recipient,o.group_id,'offer','New private message',body,CASE WHEN recipient=p_friend THEN '/friend/offer/'||o.id ELSE '/chat?conversation='||cv END,'circle-chat:'||mid); END IF;
 RETURN jsonb_build_object('message_id',mid,'conversation_id',cv);
END $$;
CREATE OR REPLACE FUNCTION public.friend_send_message_for(p_user uuid,p_offer_id uuid,p_body text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT circle_send_message_for(p_user,p_offer_id,p_user,p_body) $$;
CREATE OR REPLACE FUNCTION public.friend_send_message(p_offer_id uuid,p_body text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT friend_send_message_for(auth.uid(),p_offer_id,p_body) $$;
CREATE OR REPLACE FUNCTION public.holder_send_friend_message_for(p_user uuid,p_offer_id uuid,p_friend_user_id uuid,p_body text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF p_user IS NULL OR NOT EXISTS(SELECT 1 FROM offers WHERE id=p_offer_id AND holder_id=p_user) THEN RAISE EXCEPTION 'Only the holder can post'; END IF; RETURN circle_send_message_for(p_user,p_offer_id,p_friend_user_id,p_body); END $$;
CREATE OR REPLACE FUNCTION public.holder_send_friend_message(p_offer_id uuid,p_friend_user_id uuid,p_body text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT holder_send_friend_message_for(auth.uid(),p_offer_id,p_friend_user_id,p_body) $$;

CREATE OR REPLACE FUNCTION public.friend_threads_for(p_user uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF; RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('conversation_id',c.id,'offer_id',c.offer_id,'group_name',g.name,'holder',jsonb_build_object('user_id',p.id,'full_name',coalesce(nullif(trim(p.first_name||' '||p.last_name),''),p.display_name),'avatar_url',p.avatar_url,'avatar_path',p.avatar_path),'last_message',m.body,'last_message_at',coalesce(m.created_at,c.created_at),'unread',CASE WHEN coalesce(s.muted,false) THEN 0 ELSE(SELECT count(*) FROM chat_messages WHERE conversation_id=c.id AND sender_id IS DISTINCT FROM p_user AND created_at>coalesce(s.last_read_at,'epoch')) END) ORDER BY coalesce(m.created_at,c.created_at) DESC) FROM conversations c JOIN offers o ON o.id=c.offer_id JOIN groups g ON g.id=c.group_id JOIN profiles p ON p.id=o.holder_id LEFT JOIN chat_settings s ON s.conversation_id=c.id AND s.user_id=p_user LEFT JOIN LATERAL(SELECT body,created_at FROM chat_messages WHERE conversation_id=c.id ORDER BY created_at DESC,id DESC LIMIT 1)m ON true WHERE c.kind='friend' AND c.friend_user_id=p_user AND EXISTS(SELECT 1 FROM friend_offer_items(p_user) f WHERE f.offer_id=c.offer_id)),'[]'::jsonb); END $$;
CREATE OR REPLACE FUNCTION public.friend_threads() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT friend_threads_for(auth.uid()) $$;
CREATE OR REPLACE FUNCTION public.holder_friend_history_for(p_user uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN IF p_user IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF; RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('handoff_id',h.id,'offer_id',h.offer_id,'friend_name',h.friend_name,'friend_user_id',h.friend_user_id,'friend_contact_id',h.friend_contact_id,'status',h.status,'amount_cents',h.amount_cents,'app_used',h.app_used,'paid_at',h.paid_marked_at,'confirmed_at',h.confirmed_at,'pay_deadline',h.pay_deadline,'tickets_sent_at',h.transferred_at,'received_at',h.accepted_at) ORDER BY h.created_at DESC) FROM handoffs h WHERE h.given_to_friend AND h.seller_id=p_user),'[]'::jsonb); END $$;
CREATE OR REPLACE FUNCTION public.holder_friend_history() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT holder_friend_history_for(auth.uid()) $$;

DO $$ DECLARE f record; BEGIN FOR f IN SELECT oid::regprocedure sig,proname FROM pg_proc WHERE pronamespace='public'::regnamespace AND (proname IN('ensure_friend_conversation','circle_event','circle_handoff_step_for','circle_handoff_events','circle_offer_events','tick_circle_friend_events','circle_send_message_for','contact_invite_respond') OR proname LIKE 'holder_%friend%' OR proname IN('friend_mark_paid','friend_mark_paid_for','friend_confirm_received','friend_confirm_received_for','friend_thread','friend_thread_for','friend_threads','friend_threads_for','friend_send_message','friend_send_message_for')) LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated',f.sig); EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.sig); IF f.proname IN('holder_award_friend','holder_friend_step','holder_friend_thread','holder_send_friend_message','holder_friend_history','friend_mark_paid','friend_confirm_received','friend_thread','friend_threads','friend_send_message') THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',f.sig); END IF; END LOOP; END $$;