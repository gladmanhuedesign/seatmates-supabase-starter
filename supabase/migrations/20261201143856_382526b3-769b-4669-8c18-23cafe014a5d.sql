CREATE OR REPLACE FUNCTION public.draft_manual_pick(p_draft uuid, p_idx integer, p_game uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d drafts%ROWTYPE; holder uuid; seats text[]; secs integer; last boolean;
BEGIN
 SELECT * INTO d FROM drafts WHERE id=p_draft FOR UPDATE;
 IF NOT FOUND OR d.status<>'open' THEN RAISE EXCEPTION 'No draft is running'; END IF;
 IF d.current_idx<>p_idx THEN RAISE EXCEPTION 'That turn already passed'; END IF;
 IF NOT (p_game=ANY(d.game_ids)) THEN RAISE EXCEPTION 'That game isn''t in this draft'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(d.picks,'[]'::jsonb)) e WHERE e->>'gameId'=p_game::text) THEN RAISE EXCEPTION 'That game is already picked'; END IF;
 holder := d.pick_order[d.current_idx+1];
 SELECT p.seats INTO seats FROM packages p WHERE p.group_id=d.group_id;
 IF coalesce(cardinality(seats),0)=0 THEN RAISE EXCEPTION 'Add your seats in Setup first'; END IF;
 secs := CASE WHEN coalesce(d.pick_seconds,0)>0 THEN d.pick_seconds ELSE 60 END;
 last := d.current_idx+1>=cardinality(d.pick_order);
 INSERT INTO seat_holdings(group_id,team_game_id,seat,holder_id)
  SELECT d.group_id,p_game,s,holder FROM unnest(seats) s
  ON CONFLICT (group_id,team_game_id,seat) DO UPDATE SET holder_id=EXCLUDED.holder_id;
 UPDATE drafts SET
   picks = coalesce(picks,'[]'::jsonb) || jsonb_build_array(jsonb_build_object('gameId',p_game,'userId',holder,'at',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))),
   current_idx = d.current_idx+1,
   status = CASE WHEN last THEN 'complete' ELSE 'open' END,
   finished_at = CASE WHEN last THEN now() ELSE NULL END,
   pick_deadline_at = CASE WHEN last THEN NULL ELSE now()+make_interval(secs=>secs) END
  WHERE id=d.id;
 RETURN last;
END $$;
REVOKE ALL ON FUNCTION public.draft_manual_pick(uuid,integer,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.draft_manual_pick(uuid,integer,uuid) TO service_role;

-- give manual picks a 2-second head start over the clock
DO $$ DECLARE def text; BEGIN
 def := pg_get_functiondef('public.tick_draft_clocks()'::regprocedure);
 def := replace(def, 'pick_deadline_at<=now() ORDER BY', 'pick_deadline_at<=now()-interval ''2 seconds'' ORDER BY');
 EXECUTE def;
END $$;