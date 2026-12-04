ALTER TABLE public.trade_posts ADD COLUMN IF NOT EXISTS looking_for jsonb, ADD COLUMN IF NOT EXISTS nudged_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS trade_posts_one_open_per_game ON public.trade_posts(group_id, user_id, team_game_id) WHERE status = 'open';

CREATE OR REPLACE FUNCTION public.accept_trade(p_trade_id uuid, p_user_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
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
 UPDATE trades other SET status='declined' WHERE other.status='pending' AND other.id<>t.id AND other.group_id=t.group_id AND EXISTS(SELECT 1 FROM trade_items a JOIN trade_items b ON a.team_game_id=b.team_game_id AND a.seats && b.seats WHERE a.trade_id=other.id AND b.trade_id=t.id);
 UPDATE trade_posts p SET status='closed' WHERE p.group_id=t.group_id AND p.status='open' AND EXISTS(SELECT 1 FROM trade_items i WHERE i.trade_id=t.id AND i.team_game_id=p.team_game_id AND i.holder_id=p.user_id);
END $function$;

CREATE OR REPLACE FUNCTION public.send_trade_post_nudges()
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE p record;
BEGIN
 FOR p IN
  SELECT tp.id, tp.group_id, tp.user_id, tp.team_game_id, g.opponent_name, g.starts_at
  FROM trade_posts tp JOIN team_games g ON g.id = tp.team_game_id
  WHERE tp.status='open' AND tp.nudged_at IS NULL AND g.starts_at > now() AND g.starts_at <= now() + interval '4 days'
  FOR UPDATE OF tp SKIP LOCKED
 LOOP
  INSERT INTO notifications(user_id, group_id, kind, title, body, link, event_key)
  VALUES (p.user_id, p.group_id, 'trade',
   'No trade yet for ' || p.opponent_name || ' on ' || to_char(p.starts_at AT TIME ZONE 'America/New_York', 'Mon FMDD'),
   'Want to offer it up instead?',
   '/g/' || p.group_id || '/games?game=' || p.team_game_id || '&switch=offer',
   'trade-post-nudge:' || p.id)
  ON CONFLICT DO NOTHING;
  UPDATE trade_posts SET nudged_at = now() WHERE id = p.id;
 END LOOP;
END $function$;
REVOKE EXECUTE ON FUNCTION public.send_trade_post_nudges() FROM public, anon, authenticated;

SELECT cron.schedule('rowbird-trade-post-nudges', '23 * * * *', 'SELECT public.send_trade_post_nudges()');