-- lovable-cron-fallback-reviewed: User chose automatic start at the scheduled time without a visit; no delayed-workflow provider is enabled. One SQL-only job checks due drafts each minute, at most 1440 checks/day, with up to one minute delay and database cost disclosed.
ALTER TABLE public.groups ADD COLUMN draft_scheduled_at timestamptz, ADD COLUMN draft_start_error text, ADD COLUMN equal_rebalance boolean NOT NULL DEFAULT false;
ALTER TABLE public.group_invites ADD COLUMN dues_cents integer;
ALTER TABLE public.trades DROP CONSTRAINT trades_status_check;
ALTER TABLE public.trades ADD COLUMN proposer_received_at timestamptz, ADD COLUMN recipient_received_at timestamptz, ADD COLUMN cash_sent_at timestamptz, ADD COLUMN cash_received_at timestamptz, ADD COLUMN completed_at timestamptz;
UPDATE public.trades SET status='completed', completed_at=accepted_at, proposer_received_at=accepted_at, recipient_received_at=accepted_at WHERE status='accepted';
ALTER TABLE public.trades ADD CONSTRAINT trades_status_check CHECK(status IN ('pending','accepted','completed','declined','cancelled','countered'));
CREATE TABLE public.trade_reservations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), trade_id uuid NOT NULL REFERENCES public.trades(id) ON DELETE CASCADE,
 group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE, team_game_id uuid NOT NULL REFERENCES public.team_games(id) ON DELETE CASCADE,
 seat text NOT NULL, holder_id uuid NOT NULL REFERENCES public.profiles(id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(group_id,team_game_id,seat)
);
GRANT ALL ON public.trade_reservations TO service_role;
ALTER TABLE public.trade_reservations ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trade_reservations_updated BEFORE UPDATE ON public.trade_reservations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE OR REPLACE FUNCTION public.guard_reserved_seats() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE gid uuid; gameid uuid; occupied text[];
BEGIN
 IF TG_TABLE_NAME='offers' THEN
  IF NEW.status NOT IN ('open','awarded') THEN RETURN NEW; END IF;
  gid:=NEW.group_id; gameid:=NEW.team_game_id; occupied:=NEW.seats;
 ELSE
  IF TG_OP='UPDATE' AND NEW.holder_id IS NOT DISTINCT FROM OLD.holder_id THEN RETURN NEW; END IF;
  gid:=OLD.group_id; gameid:=OLD.team_game_id; occupied:=ARRAY[OLD.seat];
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(gid::text,0));
 IF EXISTS(SELECT 1 FROM trade_reservations r JOIN trades t ON t.id=r.trade_id WHERE r.group_id=gid AND r.team_game_id=gameid AND r.seat=ANY(occupied) AND t.status='accepted') THEN
  RAISE EXCEPTION 'These seats are reserved for an accepted trade. Complete or cancel it first.';
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_reserved_seats() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER offers_reserved_guard BEFORE INSERT OR UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.guard_reserved_seats();
CREATE TRIGGER holdings_reserved_guard BEFORE UPDATE OR DELETE ON public.seat_holdings FOR EACH ROW EXECUTE FUNCTION public.guard_reserved_seats();
CREATE OR REPLACE FUNCTION public.accept_trade(p_trade_id uuid,p_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t trades%ROWTYPE; item record; held integer;
BEGIN
 SELECT * INTO t FROM trades WHERE id=p_trade_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trade not found'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t.group_id::text,0));
 SELECT * INTO t FROM trades WHERE id=p_trade_id FOR UPDATE;
 IF t.status<>'pending' OR t.recipient_id<>p_user_id THEN RAISE EXCEPTION 'Only the recipient can accept a pending trade'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY[t.proposer_id,t.recipient_id]) u WHERE NOT EXISTS(SELECT 1 FROM group_roles r WHERE r.group_id=t.group_id AND r.user_id=u AND role IN ('owner','admin','member'))) THEN RAISE EXCEPTION 'Both people must still belong to this group'; END IF;
 FOR item IN SELECT * FROM trade_items WHERE trade_id=t.id LOOP
  IF item.holder_id NOT IN(t.proposer_id,t.recipient_id) THEN RAISE EXCEPTION 'Invalid trade holder'; END IF;
  IF EXISTS(SELECT 1 FROM offers o WHERE o.group_id=t.group_id AND o.team_game_id=item.team_game_id AND o.status IN('open','awarded') AND o.seats && item.seats) THEN RAISE EXCEPTION 'Finish or withdraw the active offer first'; END IF;
  SELECT count(*) INTO held FROM seat_holdings h WHERE h.group_id=t.group_id AND h.team_game_id=item.team_game_id AND h.holder_id=item.holder_id AND h.seat=ANY(item.seats);
  IF held<>cardinality(item.seats) THEN RAISE EXCEPTION 'The seats have changed; ask for a new trade'; END IF;
  INSERT INTO trade_reservations(trade_id,group_id,team_game_id,seat,holder_id) SELECT t.id,t.group_id,item.team_game_id,s,item.holder_id FROM unnest(item.seats) s;
 END LOOP;
 UPDATE trades SET status='accepted',accepted_at=now() WHERE id=t.id;
 UPDATE trades other SET status='cancelled' WHERE other.status='pending' AND other.id<>t.id AND other.group_id=t.group_id AND EXISTS(SELECT 1 FROM trade_items a JOIN trade_items b ON a.team_game_id=b.team_game_id AND a.seats && b.seats WHERE a.trade_id=other.id AND b.trade_id=t.id);
 UPDATE trade_posts p SET status='closed' WHERE p.group_id=t.group_id AND EXISTS(SELECT 1 FROM trade_items i WHERE i.trade_id=t.id AND i.team_game_id=p.team_game_id AND i.holder_id=p.user_id);
END $$;
REVOKE ALL ON FUNCTION public.accept_trade(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.accept_trade(uuid,uuid) TO service_role;
CREATE FUNCTION public.confirm_trade(p_trade_id uuid,p_user_id uuid,p_action text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t trades%ROWTYPE; item record;
BEGIN
 SELECT * INTO t FROM trades WHERE id=p_trade_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trade not found'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t.group_id::text,0));
 SELECT * INTO t FROM trades WHERE id=p_trade_id FOR UPDATE;
 IF p_user_id NOT IN(t.proposer_id,t.recipient_id) THEN RAISE EXCEPTION 'Only trade participants can confirm'; END IF;
 IF NOT EXISTS(SELECT 1 FROM group_roles WHERE group_id=t.group_id AND user_id=p_user_id AND role IN('owner','admin','member')) THEN RAISE EXCEPTION 'Group membership required'; END IF;
 IF t.status='completed' THEN RETURN 'completed'; END IF;
 IF t.status<>'accepted' THEN RAISE EXCEPTION 'This trade is not awaiting confirmation'; END IF;
 IF p_action='cancel' THEN
  IF t.proposer_received_at IS NOT NULL OR t.recipient_received_at IS NOT NULL OR t.cash_sent_at IS NOT NULL OR t.cash_received_at IS NOT NULL THEN RAISE EXCEPTION 'A confirmed exchange cannot be cancelled'; END IF;
  UPDATE trades SET status='cancelled' WHERE id=t.id;
  DELETE FROM trade_reservations WHERE trade_id=t.id; RETURN 'cancelled';
 ELSIF p_action='tickets_received' THEN
  IF p_user_id=t.proposer_id THEN UPDATE trades SET proposer_received_at=coalesce(proposer_received_at,now()) WHERE id=t.id;
  ELSE UPDATE trades SET recipient_received_at=coalesce(recipient_received_at,now()) WHERE id=t.id; END IF;
 ELSIF p_action='cash_sent' THEN
  IF t.cash_cents=0 OR p_user_id IS DISTINCT FROM t.cash_from THEN RAISE EXCEPTION 'Only the cash payer can mark payment sent'; END IF;
  UPDATE trades SET cash_sent_at=coalesce(cash_sent_at,now()) WHERE id=t.id;
 ELSIF p_action='cash_received' THEN
  IF t.cash_cents=0 OR p_user_id=t.cash_from THEN RAISE EXCEPTION 'Only the cash recipient can confirm payment'; END IF;
  IF t.cash_sent_at IS NULL THEN RAISE EXCEPTION 'Wait for payment to be marked sent'; END IF;
  UPDATE trades SET cash_received_at=coalesce(cash_received_at,now()) WHERE id=t.id;
 ELSE RAISE EXCEPTION 'Unknown confirmation'; END IF;
 SELECT * INTO t FROM trades WHERE id=t.id;
 IF t.proposer_received_at IS NOT NULL AND t.recipient_received_at IS NOT NULL AND (t.cash_cents=0 OR (t.cash_sent_at IS NOT NULL AND t.cash_received_at IS NOT NULL)) THEN
  UPDATE trades SET status='completed',completed_at=now() WHERE id=t.id;
  FOR item IN SELECT * FROM trade_items WHERE trade_id=t.id LOOP
   IF (SELECT count(*) FROM seat_holdings WHERE group_id=t.group_id AND team_game_id=item.team_game_id AND holder_id=item.holder_id AND seat=ANY(item.seats))<>cardinality(item.seats) THEN RAISE EXCEPTION 'Reserved seat ownership changed'; END IF;
   UPDATE seat_holdings SET holder_id=CASE WHEN item.holder_id=t.proposer_id THEN t.recipient_id ELSE t.proposer_id END WHERE group_id=t.group_id AND team_game_id=item.team_game_id AND seat=ANY(item.seats);
  END LOOP;
  DELETE FROM trade_reservations WHERE trade_id=t.id; RETURN 'completed';
 END IF; RETURN 'accepted';
END $$;
REVOKE ALL ON FUNCTION public.confirm_trade(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_trade(uuid,uuid,text) TO service_role;
CREATE FUNCTION public.resize_group(p_group_id uuid,p_people integer,p_rebalance boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g groups%ROWTYPE; joined integer; slot integer:=0; m record; cents integer;
BEGIN
 SELECT * INTO g FROM groups WHERE id=p_group_id FOR UPDATE;
 IF NOT FOUND OR p_people NOT BETWEEN 1 AND 12 THEN RAISE EXCEPTION 'Choose between 1 and 12 people'; END IF;
 SELECT count(*) INTO joined FROM group_members m WHERE m.group_id=g.id AND EXISTS(SELECT 1 FROM group_roles r WHERE r.group_id=g.id AND r.user_id=m.user_id AND role IN('owner','admin','member'));
 IF p_people<joined THEN RAISE EXCEPTION 'Planned size cannot be smaller than the joined member count'; END IF;
 IF EXISTS(SELECT 1 FROM drafts WHERE group_id=g.id AND status='open') THEN RAISE EXCEPTION 'Finish the active draft before changing group size'; END IF;
 UPDATE groups SET split_people_count=p_people,equal_rebalance=CASE WHEN p_rebalance THEN true ELSE equal_rebalance END WHERE id=g.id;
 IF p_rebalance THEN
  FOR m IN SELECT gm.user_id FROM group_members gm WHERE gm.group_id=g.id AND EXISTS(SELECT 1 FROM group_roles r WHERE r.group_id=g.id AND r.user_id=gm.user_id AND role IN('owner','admin','member')) ORDER BY gm.created_at,gm.user_id LOOP
   cents:=g.cost_cents/p_people+CASE WHEN slot<g.cost_cents%p_people THEN 1 ELSE 0 END;
   UPDATE group_members SET share_weight=1,dues_cents=cents WHERE group_id=g.id AND user_id=m.user_id; slot:=slot+1;
  END LOOP;
  FOR m IN SELECT id FROM group_invites WHERE group_id=g.id AND accepted_at IS NULL ORDER BY created_at,id LOOP
   cents:=g.cost_cents/p_people+CASE WHEN slot<g.cost_cents%p_people THEN 1 ELSE 0 END;
   UPDATE group_invites SET share_weight=1,dues_cents=cents WHERE id=m.id; slot:=slot+1;
  END LOOP;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.resize_group(uuid,integer,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.resize_group(uuid,integer,boolean) TO service_role;
CREATE FUNCTION public.tick_scheduled_drafts() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g groups%ROWTYPE; seats text[]; gameids uuid[]; pickids uuid[]; member_count integer; game_count integer; ready boolean;
BEGIN
 FOR g IN SELECT * FROM groups WHERE assign_method='draft' AND draft_scheduled_at<=now() AND NOT EXISTS(SELECT 1 FROM drafts WHERE group_id=groups.id AND status IN('open','complete')) FOR UPDATE SKIP LOCKED LOOP
  BEGIN
   SELECT p.seats INTO seats FROM packages p WHERE p.group_id=g.id;
   IF coalesce(cardinality(seats),0)=0 THEN RAISE EXCEPTION 'Add seats in Setup'; END IF;
   SELECT count(*),bool_and(prefs_submitted_at IS NOT NULL) INTO member_count,ready FROM group_members WHERE group_id=g.id AND share_weight>0;
   IF member_count<g.split_people_count THEN RAISE EXCEPTION 'Waiting for the planned roster to join'; END IF;
   IF g.assign_started_at IS NULL AND NOT(coalesce(ready,false) OR coalesce(g.pref_deadline<=now(),false)) THEN RAISE EXCEPTION 'Waiting for preferences or the answer deadline'; END IF;
   SELECT array_agg(t.id ORDER BY t.starts_at,t.id) INTO gameids FROM team_games t WHERE t.team_id=g.team_id AND t.status<>'cancelled' AND (g.plan_type='full' OR EXISTS(SELECT 1 FROM group_games gg WHERE gg.group_id=g.id AND gg.team_game_id=t.id));
   game_count:=coalesce(cardinality(gameids),0); IF game_count=0 THEN RAISE EXCEPTION 'No games in this plan'; END IF;
   WITH raw AS(SELECT user_id,created_at,share_weight*game_count/sum(share_weight) OVER() AS quota FROM group_members WHERE group_id=g.id AND share_weight>0), ranked AS(SELECT *,floor(quota)::integer AS base,row_number() OVER(ORDER BY quota-floor(quota) DESC,created_at,user_id) AS remainder_rank FROM raw), counts AS(SELECT *,base+CASE WHEN remainder_rank<=game_count-sum(base) OVER() THEN 1 ELSE 0 END AS picks FROM ranked), ordered AS(SELECT *,row_number() OVER(ORDER BY picks DESC,created_at,user_id) AS position FROM counts WHERE picks>0), rounds AS(SELECT user_id,position,round FROM ordered CROSS JOIN LATERAL generate_series(0,picks::integer-1) round)
   SELECT array_agg(user_id ORDER BY round,CASE WHEN round%2=0 THEN position ELSE -position END) INTO pickids FROM rounds;
   DELETE FROM seat_holdings WHERE group_id=g.id AND team_game_id=ANY(gameids);
   INSERT INTO drafts(group_id,status,pick_order,current_idx,game_ids,picks,started_at) VALUES(g.id,'open',pickids,0,gameids,'[]'::jsonb,now());
   UPDATE groups SET assign_started_at=coalesce(assign_started_at,now()),draft_start_error=NULL WHERE id=g.id;
   INSERT INTO notifications(user_id,group_id,kind,title,body,link) SELECT user_id,g.id,'group','The live draft has started','Your scheduled draft is ready.','/g/'||g.id||'/draft' FROM group_members WHERE group_id=g.id AND share_weight>0;
  EXCEPTION WHEN OTHERS THEN UPDATE groups SET draft_start_error=SQLERRM WHERE id=g.id; END;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.tick_scheduled_drafts() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.tick_scheduled_drafts() TO service_role;
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('rowbird-scheduled-drafts','* * * * *','SELECT public.tick_scheduled_drafts()');
CREATE FUNCTION public.broadcast_chat_hint() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE recipient uuid;
BEGIN
 FOR recipient IN WITH c AS(SELECT * FROM public.conversations WHERE id=NEW.conversation_id), eligible AS(
 SELECT r.user_id FROM c JOIN public.group_roles r ON r.group_id=c.group_id WHERE c.kind='group' AND r.role IN('owner','admin','member')
 UNION SELECT o.holder_id FROM c JOIN public.offers o ON o.id=c.offer_id WHERE c.kind='offer'
 UNION SELECT r.user_id FROM c JOIN public.offers o ON o.id=c.offer_id JOIN public.group_roles r ON r.group_id=o.group_id WHERE c.kind='offer' AND r.role IN('owner','admin')
 UNION SELECT u.user_id FROM c JOIN public.offers o ON o.id=c.offer_id JOIN public.offer_tiers t ON t.offer_id=o.id CROSS JOIN LATERAL unnest(t.user_ids) u(user_id) WHERE c.kind='offer' AND t.idx<=o.current_tier
 UNION SELECT h.buyer_id FROM c JOIN public.handoffs h ON h.offer_id=c.offer_id WHERE c.kind='offer'
 UNION SELECT u.user_id FROM c JOIN public.handoffs h ON h.id=c.handoff_id CROSS JOIN LATERAL(VALUES(h.buyer_id),(h.seller_id)) u(user_id) WHERE c.kind='direct'
 UNION SELECT p.user_id FROM c JOIN public.conversation_participants p ON p.conversation_id=c.id WHERE(c.kind='custom' OR(c.kind='direct' AND c.handoff_id IS NULL)) AND EXISTS(SELECT 1 FROM public.group_roles r WHERE r.group_id=c.group_id AND r.user_id=p.user_id AND r.role IN('owner','admin','member')))
 SELECT e.user_id FROM eligible e WHERE e.user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM c JOIN public.user_blocks b ON(b.blocker_id=NEW.sender_id AND b.blocked_id=e.user_id) OR(b.blocked_id=NEW.sender_id AND b.blocker_id=e.user_id) WHERE c.kind='direct' AND NEW.sender_id IS NOT NULL)
 LOOP
  BEGIN PERFORM realtime.send('{}'::jsonb,'chat_changed','chat:user:'||recipient::text,true); EXCEPTION WHEN OTHERS THEN RAISE WARNING 'Chat refresh hint unavailable'; END;
 END LOOP; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.broadcast_chat_hint() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER chat_message_hint AFTER INSERT ON public.chat_messages FOR EACH ROW EXECUTE FUNCTION public.broadcast_chat_hint();