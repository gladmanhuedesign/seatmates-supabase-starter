-- lovable-cron-fallback-reviewed: draft pick clocks (30s minimum) must expire on time with nobody connected; no event exists at a deadline, and the job does nothing when no draft is open
CREATE OR REPLACE FUNCTION public.tick_draft_clocks() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d drafts%ROWTYPE; holder uuid; gid uuid; seats text[]; secs integer; guard integer;
BEGIN
 UPDATE drafts SET pick_deadline_at = now() + make_interval(secs => CASE WHEN coalesce(pick_seconds,0)>0 THEN pick_seconds ELSE 60 END)
  WHERE status='open' AND pick_deadline_at IS NULL;
 FOR guard IN 1..500 LOOP
  SELECT * INTO d FROM drafts WHERE status='open' AND pick_deadline_at<=now() ORDER BY pick_deadline_at LIMIT 1 FOR UPDATE SKIP LOCKED;
  EXIT WHEN NOT FOUND;
  secs := CASE WHEN coalesce(d.pick_seconds,0)>0 THEN d.pick_seconds ELSE 60 END;
  holder := d.pick_order[d.current_idx+1];
  gid := NULL;
  SELECT t.id INTO gid FROM team_games t
   LEFT JOIN game_preferences p ON p.team_game_id=t.id AND p.group_id=d.group_id AND p.user_id=holder
   WHERE t.id=ANY(d.game_ids)
     AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(d.picks,'[]'::jsonb)) e WHERE e->>'gameId'=t.id::text)
   ORDER BY (p.preference='cant') IS TRUE, (p.preference='want') IS NOT TRUE, t.starts_at, t.id
   LIMIT 1;
  IF holder IS NULL OR gid IS NULL THEN
   UPDATE drafts SET status='complete', finished_at=now(), pick_deadline_at=NULL WHERE id=d.id;
   CONTINUE;
  END IF;
  SELECT p.seats INTO seats FROM packages p WHERE p.group_id=d.group_id;
  IF coalesce(cardinality(seats),0)=0 THEN
   UPDATE drafts SET pick_deadline_at=now()+make_interval(secs=>secs) WHERE id=d.id; CONTINUE;
  END IF;
  INSERT INTO seat_holdings(group_id,team_game_id,seat,holder_id)
   SELECT d.group_id,gid,s,holder FROM unnest(seats) s
   ON CONFLICT (group_id,team_game_id,seat) DO UPDATE SET holder_id=EXCLUDED.holder_id;
  UPDATE drafts SET
    picks = coalesce(picks,'[]'::jsonb) || jsonb_build_array(jsonb_build_object('gameId',gid,'userId',holder,'at',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'auto',true)),
    current_idx = d.current_idx+1,
    status = CASE WHEN d.current_idx+1>=cardinality(d.pick_order) THEN 'complete' ELSE 'open' END,
    finished_at = CASE WHEN d.current_idx+1>=cardinality(d.pick_order) THEN now() ELSE NULL END,
    pick_deadline_at = CASE WHEN d.current_idx+1>=cardinality(d.pick_order) THEN NULL ELSE now()+make_interval(secs=>secs) END
   WHERE id=d.id AND current_idx=d.current_idx;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.tick_draft_clocks() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.tick_draft_clocks() TO service_role;
SELECT cron.schedule('rowbird-draft-clocks','15 seconds','SELECT public.tick_draft_clocks()');