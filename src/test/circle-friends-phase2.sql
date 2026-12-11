-- Circle Friends phase 2. Run with the connected database SQL tool; the final RAISE rolls everything back.
DO $$
DECLARE owner uuid; gid uuid; gameid uuid; past_game uuid; oid uuid; oid2 uuid; cid uuid; f1 uuid := gen_random_uuid(); f2 uuid := gen_random_uuid();
 h jsonb; item jsonb; r jsonb; inv uuid; n integer; nid uuid; k text;
 allowed text[] := ARRAY['offer_id','status','my_answer','can_respond','game','seat_package','seats','price_cents','note','group_name','offered_by'];
BEGIN
 SELECT g.id, g.created_by INTO gid, owner FROM public.groups g WHERE NOT g.is_demo AND g.team_id IS NOT NULL LIMIT 1;
 SELECT t.id INTO gameid FROM public.team_games t WHERE t.starts_at>now()+interval '2 days' ORDER BY t.starts_at LIMIT 1;
 INSERT INTO auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_user_meta_data,created_at,updated_at) VALUES
  (f1,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',NULL,now(),'{}',now(),now()),
  (f2,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',NULL,now(),'{}',now(),now());
 UPDATE auth.users SET email=CASE WHEN id=f1 THEN 'f1-'||f1 ELSE 'f2-'||f2 END||'@example.test' WHERE id IN (f1,f2);
 INSERT INTO public.circle_contacts(group_id,owner_user_id,first_name,last_name,email) VALUES(gid,owner,'Fay','One','f1-'||f1||'@example.test') RETURNING id INTO cid;
 IF (SELECT user_id FROM public.circle_contacts WHERE id=cid) IS DISTINCT FROM f1 THEN RAISE EXCEPTION 'contact not linked'; END IF;
 INSERT INTO public.offers(group_id,team_game_id,holder_id,seats,price_cents,note,claim_rule,status) VALUES(gid,gameid,owner,ARRAY['Z1'],2500,'hi','first','open') RETURNING id INTO oid;
 INSERT INTO public.offer_contact_invites(offer_id,contact_id,token) VALUES(oid,cid,repeat('e1',24)) RETURNING id INTO inv;
 IF (SELECT friend_user_id FROM public.offer_contact_invites WHERE id=inv) IS DISTINCT FROM f1 THEN RAISE EXCEPTION 'invite friend not set'; END IF;

 -- Friend 1 sees it, with only allowed keys
 PERFORM set_config('request.jwt.claims', json_build_object('sub',f1,'role','authenticated')::text, true);
 h := public.friend_home();
 IF jsonb_array_length(h->'offers_for_you')<>1 THEN RAISE EXCEPTION 'friend 1 should see 1 offer: %', h; END IF;
 IF (SELECT array_agg(x ORDER BY x) FROM jsonb_object_keys(h) x) <> ARRAY['offers_for_you','past','unread_notifications','your_games'] THEN RAISE EXCEPTION 'home keys %', h; END IF;
 item := h->'offers_for_you'->0;
 FOR k IN SELECT jsonb_object_keys(item) LOOP IF NOT k = ANY(allowed) THEN RAISE EXCEPTION 'unexpected key %', k; END IF; END LOOP;
 IF (SELECT array_agg(x ORDER BY x) FROM jsonb_object_keys(item->'offered_by') x) <> ARRAY['avatar_path','avatar_url','full_name'] THEN RAISE EXCEPTION 'offered_by keys'; END IF;
 IF item::text ~* '(email|phone|roster|claims|contacts|ledger|dues|f1-)' THEN RAISE EXCEPTION 'private data leaked: %', item; END IF;
 IF public.friend_offer(oid)->>'status'<>'open' THEN RAISE EXCEPTION 'offer not open'; END IF;

 -- Friend 2 gets not found, and can't claim
 PERFORM set_config('request.jwt.claims', json_build_object('sub',f2,'role','authenticated')::text, true);
 BEGIN PERFORM public.friend_offer(oid); RAISE EXCEPTION 'f2 saw offer'; EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL; END;
 BEGIN PERFORM public.friend_claim(oid); RAISE EXCEPTION 'f2 claimed'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%weren''t invited%' THEN RAISE; END IF; END;
 IF jsonb_array_length(public.friend_home()->'offers_for_you')<>0 THEN RAISE EXCEPTION 'f2 sees offers'; END IF;

 -- Friend 1 claims: same records as the link, idempotent, invite in step, holder notified once
 PERFORM set_config('request.jwt.claims', json_build_object('sub',f1,'role','authenticated')::text, true);
 r := public.friend_claim(oid);
 IF r->>'answer'<>'claimed' OR NOT (r->>'newly')::boolean THEN RAISE EXCEPTION 'claim %', r; END IF;
 IF (SELECT claimed_at FROM public.offer_contact_invites WHERE id=inv) IS NULL THEN RAISE EXCEPTION 'invite not claimed'; END IF;
 r := public.friend_claim(oid);
 IF (r->>'newly')::boolean THEN RAISE EXCEPTION 'not idempotent'; END IF;
 IF (SELECT count(*) FROM public.notifications WHERE user_id=owner AND link='/offer/'||oid)<>1 THEN RAISE EXCEPTION 'holder notice count'; END IF;
 IF EXISTS(SELECT 1 FROM public.claims WHERE offer_id=oid) OR EXISTS(SELECT 1 FROM public.group_roles WHERE user_id=f1) THEN RAISE EXCEPTION 'friend got member records'; END IF;
 IF public.friend_offer(oid)->>'status'<>'claimed' THEN RAISE EXCEPTION 'status not claimed'; END IF;

 -- Pass on a second offer; closed and started offers are rejected
 INSERT INTO public.offers(group_id,team_game_id,holder_id,seats,price_cents,note,claim_rule,status) VALUES(gid,gameid,owner,ARRAY['Z2'],0,'','first','open') RETURNING id INTO oid2;
 INSERT INTO public.offer_contact_invites(offer_id,contact_id,token) VALUES(oid2,cid,repeat('e2',24));
 IF public.friend_pass(oid2)->>'answer'<>'passed' THEN RAISE EXCEPTION 'pass'; END IF;
 IF (SELECT passed_at FROM public.offer_contact_invites WHERE offer_id=oid2) IS NULL THEN RAISE EXCEPTION 'invite not passed'; END IF;
 IF public.friend_pass(oid2)->>'newly'<>'false' THEN RAISE EXCEPTION 'pass not idempotent'; END IF;
 UPDATE public.offers SET status='withdrawn' WHERE id=oid2;
 BEGIN PERFORM public.friend_claim(oid2); RAISE EXCEPTION 'closed accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%isn''t available%' THEN RAISE; END IF; END;
 UPDATE public.offers SET status='open' WHERE id=oid2;
 UPDATE public.offer_contact_invites SET passed_at=NULL WHERE offer_id=oid2;
 SELECT t.id INTO past_game FROM public.team_games t WHERE t.starts_at<now() LIMIT 1;
 UPDATE public.offers SET team_game_id=past_game WHERE id=oid2;
 BEGIN PERFORM public.friend_claim(oid2); RAISE EXCEPTION 'started accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%already started%' THEN RAISE; END IF; END;
 IF public.friend_offer(oid2)->>'status'<>'expired' THEN RAISE EXCEPTION 'started offer not expired'; END IF;

 -- Removing the contact hides open offers and keeps finished ones
 DELETE FROM public.circle_contacts WHERE id=cid;
 BEGIN PERFORM public.friend_offer(oid); RAISE EXCEPTION 'open offer visible after removal'; EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL; END;
 IF public.friend_offer(oid2)->>'status'<>'expired' THEN RAISE EXCEPTION 'finished history lost'; END IF;
 BEGIN PERFORM public.friend_claim(oid); RAISE EXCEPTION 'claim after removal'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%weren''t invited%' THEN RAISE; END IF; END;

 -- Notifications: own rows only
 INSERT INTO public.notifications(user_id,kind,title,body) VALUES(f2,'offer','for f2','') RETURNING id INTO nid;
 IF public.friend_mark_read(ARRAY[nid])<>0 OR (SELECT read_at FROM public.notifications WHERE id=nid) IS NOT NULL THEN RAISE EXCEPTION 'marked another user''s notification'; END IF;
 IF public.friend_notifications()::text LIKE '%for f2%' THEN RAISE EXCEPTION 'saw another user''s notifications'; END IF;

 -- Grants: authenticated only for public RPCs, internals hidden
 FOREACH k IN ARRAY ARRAY['public.friend_home()','public.friend_offer(uuid)','public.friend_claim(uuid)','public.friend_pass(uuid)','public.friend_notifications(timestamptz)','public.friend_mark_read(uuid[])'] LOOP
  IF has_function_privilege('anon',k,'EXECUTE') THEN RAISE EXCEPTION 'anon can run %', k; END IF;
  IF NOT has_function_privilege('authenticated',k,'EXECUTE') THEN RAISE EXCEPTION 'authenticated cannot run %', k; END IF;
 END LOOP;
 FOREACH k IN ARRAY ARRAY['public.contact_invite_respond(uuid,text)','public.friend_offer_items(uuid)','public.friend_respond(uuid,text)'] LOOP
  IF has_function_privilege('anon',k,'EXECUTE') OR has_function_privilege('authenticated',k,'EXECUTE') THEN RAISE EXCEPTION 'internal exposed %', k; END IF;
 END LOOP;
 RAISE EXCEPTION 'ALL_PHASE2_CHECKS_PASSED';
END $$;
