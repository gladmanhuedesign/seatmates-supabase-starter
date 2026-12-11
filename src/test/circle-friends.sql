-- Run with the connected database SQL tool. All fixtures roll back (the final RAISE aborts the transaction).
DO $$
DECLARE owner uuid; gid uuid; gameid uuid; oid uuid; cid uuid; tok text := repeat('ab',24); friend uuid := gen_random_uuid(); n integer;
BEGIN
 SELECT id INTO owner FROM public.profiles ORDER BY created_at LIMIT 1;
 SELECT g.id INTO gid FROM public.groups g WHERE NOT g.is_demo LIMIT 1;
 SELECT t.id INTO gameid FROM public.team_games t WHERE t.starts_at>now()+interval '2 days' LIMIT 1;
 -- waitlist: non-contact blocked, matching contact allowed
 IF public.signup_gate('nobody-'||friend||'@example.test',NULL,NULL) THEN RAISE EXCEPTION 'non-contact allowed'; END IF;
 INSERT INTO public.circle_contacts(group_id,owner_user_id,first_name,last_name,email,phone) VALUES(gid,owner,'Sam','Test','sam-'||friend||'@example.test','(313) 555-9911') RETURNING id INTO cid;
 IF NOT public.signup_gate('SAM-'||friend||'@example.test',NULL,NULL) THEN RAISE EXCEPTION 'contact email blocked'; END IF;
 IF NOT public.signup_gate(NULL,'13135559911',NULL) THEN RAISE EXCEPTION 'contact phone blocked'; END IF;
 -- claim tokens
 INSERT INTO public.offers(group_id,team_game_id,holder_id,seats,price_cents,note,claim_rule,status) VALUES(gid,gameid,owner,ARRAY['Z1'],0,'','first','open') RETURNING id INTO oid;
 INSERT INTO public.offer_contact_invites(offer_id,contact_id,token) VALUES(oid,cid,tok);
 IF NOT public.signup_gate('sam-'||friend||'@example.test',NULL,tok) THEN RAISE EXCEPTION 'valid token rejected'; END IF;
 IF public.signup_gate(NULL,'13135550000',repeat('cd',24)) THEN RAISE EXCEPTION 'unknown token accepted'; END IF;
 IF public.signup_gate(NULL,'13135550000',tok) THEN RAISE EXCEPTION 'token accepted for a different address'; END IF;
 UPDATE public.offers SET status='cancelled' WHERE id=oid;
 IF public.signup_gate('other@example.test',NULL,tok) THEN RAISE EXCEPTION 'expired token accepted'; END IF;
 -- linking: unverified does nothing, verified links once, idempotent, no group_roles
 INSERT INTO auth.users(id,instance_id,aud,role,email,raw_user_meta_data,created_at,updated_at) VALUES(friend,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','sam-'||friend||'@example.test','{}',now(),now());
 IF public.friend_link_contacts_for(friend)<>0 THEN RAISE EXCEPTION 'linked an unverified email'; END IF;
 UPDATE auth.users SET email_confirmed_at=now() WHERE id=friend;
 IF public.friend_link_contacts_for(friend)<>1 THEN RAISE EXCEPTION 'verified match not linked'; END IF;
 IF public.friend_link_contacts_for(friend)<>0 THEN RAISE EXCEPTION 'not idempotent'; END IF;
 IF EXISTS(SELECT 1 FROM public.group_roles WHERE user_id=friend) THEN RAISE EXCEPTION 'friend got a group role'; END IF;
 -- used token: contact already linked
 UPDATE public.offers SET status='open' WHERE id=oid;
 IF public.signup_gate(NULL,'13135550000',tok) THEN RAISE EXCEPTION 'used token accepted'; END IF;
 -- editing the address resets the link; a new contact for a verified account links at once
 UPDATE public.circle_contacts SET email='changed-'||friend||'@example.test' WHERE id=cid;
 IF (SELECT user_id FROM public.circle_contacts WHERE id=cid) IS NOT NULL THEN RAISE EXCEPTION 'link survived an address change'; END IF;
 INSERT INTO public.circle_contacts(group_id,owner_user_id,first_name,last_name,email) VALUES(gid,owner,'Sam','Two','sam-'||friend||'@example.test') RETURNING id INTO cid;
 IF (SELECT user_id FROM public.circle_contacts WHERE id=cid) IS DISTINCT FROM friend THEN RAISE EXCEPTION 'existing account not linked on add'; END IF;
 -- anon cannot execute
 IF has_function_privilege('anon','public.friend_link_contacts()','EXECUTE') THEN RAISE EXCEPTION 'anon can link'; END IF;
 IF has_function_privilege('authenticated','public.friend_link_contacts_for(uuid)','EXECUTE') THEN RAISE EXCEPTION 'inner linker exposed'; END IF;
 IF has_function_privilege('anon','public.signup_gate(text,text,text)','EXECUTE') THEN RAISE EXCEPTION 'signup gate exposed'; END IF;
 RAISE EXCEPTION 'ALL_CIRCLE_FRIEND_CHECKS_PASSED';
END $$;
