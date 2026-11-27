CREATE OR REPLACE FUNCTION public.resize_group(p_group_id uuid,p_people integer,p_rebalance boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE g groups%ROWTYPE; joined integer; slot integer:=0; m record; cents integer;
BEGIN
 SELECT * INTO g FROM groups WHERE id=p_group_id FOR UPDATE;
 IF NOT FOUND OR p_people NOT BETWEEN 1 AND 12 THEN RAISE EXCEPTION 'Choose between 1 and 12 people'; END IF;
 SELECT count(*) INTO joined FROM group_members gm WHERE gm.group_id=g.id AND EXISTS(SELECT 1 FROM group_roles r WHERE r.group_id=g.id AND r.user_id=gm.user_id AND role IN('owner','admin','member'));
 IF p_people<joined THEN RAISE EXCEPTION 'Planned size cannot be smaller than the joined member count'; END IF;
 IF EXISTS(SELECT 1 FROM drafts WHERE group_id=g.id AND status='open') THEN RAISE EXCEPTION 'Finish the active draft before changing group size'; END IF;
 UPDATE groups SET split_people_count=p_people,equal_rebalance=CASE WHEN p_rebalance THEN true ELSE equal_rebalance END WHERE id=g.id;
 IF p_rebalance THEN
  FOR m IN SELECT gm.user_id FROM group_members gm WHERE gm.group_id=g.id AND EXISTS(SELECT 1 FROM group_roles r WHERE r.group_id=g.id AND r.user_id=gm.user_id AND role IN('owner','admin','member')) ORDER BY gm.created_at,gm.user_id LOOP
   cents:=g.cost_cents/p_people+CASE WHEN slot<g.cost_cents%p_people THEN 1 ELSE 0 END;
   UPDATE group_members SET share_weight=1,dues_cents=cents WHERE group_id=g.id AND user_id=m.user_id; slot:=slot+1;
  END LOOP;
  FOR m IN SELECT gi.id FROM group_invites gi WHERE gi.group_id=g.id AND gi.accepted_at IS NULL ORDER BY gi.created_at,gi.id LOOP
   cents:=g.cost_cents/p_people+CASE WHEN slot<g.cost_cents%p_people THEN 1 ELSE 0 END;
   UPDATE group_invites SET share_weight=1,dues_cents=cents WHERE id=m.id; slot:=slot+1;
  END LOOP;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.resize_group(uuid,integer,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.resize_group(uuid,integer,boolean) TO service_role;