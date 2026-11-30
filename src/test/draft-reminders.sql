-- Run with the connected database SQL tool. All fixtures roll back.
BEGIN;
DO $$
DECLARE uid uuid; gid uuid := gen_random_uuid(); clock timestamptz := now(); total integer;
BEGIN
 SELECT id INTO uid FROM public.profiles ORDER BY created_at LIMIT 1;
 IF uid IS NULL THEN RAISE EXCEPTION 'A profile is required for reminder checks'; END IF;
 IF public.draft_reminder_stage(clock + interval '61 minutes',clock) IS NOT NULL THEN RAISE EXCEPTION 'Reminder sent before one hour'; END IF;
 IF public.draft_reminder_stage(clock + interval '1 hour',clock) IS DISTINCT FROM 'hour' THEN RAISE EXCEPTION 'One-hour reminder missing'; END IF;
 IF public.draft_reminder_stage(clock + interval '5 minutes',clock) IS DISTINCT FROM 'soon' THEN RAISE EXCEPTION 'Five-minute reminder missing'; END IF;
 IF public.draft_reminder_stage(clock,clock) IS NOT NULL THEN RAISE EXCEPTION 'Reminder sent after start'; END IF;

 INSERT INTO public.groups(id,name,season,created_by,member_code,friend_code,assign_method,draft_scheduled_at)
 VALUES(gid,'Reminder test','2026',uid,gid::text,gid::text||'-friend','draft',clock + interval '1 hour');
 INSERT INTO public.group_members(group_id,user_id,share_weight) VALUES(gid,uid,1);
 INSERT INTO public.group_roles(group_id,user_id,role) VALUES(gid,uid,'member');
 PERFORM public.send_due_draft_reminders(clock);
 SELECT count(*) INTO total FROM public.notifications WHERE group_id=gid AND event_key LIKE '%:hour:%';
 IF total<>1 THEN RAISE EXCEPTION 'Expected one one-hour reminder, got %',total; END IF;
 PERFORM public.send_due_draft_reminders(clock);
 SELECT count(*) INTO total FROM public.notifications WHERE group_id=gid;
 IF total<>1 THEN RAISE EXCEPTION 'Duplicate one-hour reminder'; END IF;

 PERFORM public.send_due_draft_reminders(clock + interval '55 minutes');
 SELECT count(*) INTO total FROM public.notifications WHERE group_id=gid AND event_key LIKE '%:soon:%';
 IF total<>1 THEN RAISE EXCEPTION 'Expected one five-minute reminder'; END IF;
 PERFORM public.send_due_draft_reminders(clock + interval '56 minutes');
 SELECT count(*) INTO total FROM public.notifications WHERE group_id=gid;
 IF total<>2 THEN RAISE EXCEPTION 'Duplicate five-minute reminder'; END IF;

 UPDATE public.groups SET draft_scheduled_at=clock + interval '2 hours' WHERE id=gid;
 PERFORM public.send_due_draft_reminders(clock + interval '1 hour');
 SELECT count(*) INTO total FROM public.notifications WHERE group_id=gid;
 IF total<>3 THEN RAISE EXCEPTION 'Rescheduled draft must get its own reminder'; END IF;

 UPDATE public.groups SET draft_scheduled_at=NULL WHERE id=gid;
 PERFORM public.send_due_draft_reminders(clock + interval '115 minutes');
 SELECT count(*) INTO total FROM public.notifications WHERE group_id=gid;
 IF total<>3 THEN RAISE EXCEPTION 'Cancelled draft sent reminder'; END IF;

 UPDATE public.groups SET draft_scheduled_at=clock + interval '3 hours' WHERE id=gid;
 DELETE FROM public.group_roles WHERE group_id=gid;
 PERFORM public.send_due_draft_reminders(clock + interval '175 minutes');
 SELECT count(*) INTO total FROM public.notifications WHERE group_id=gid;
 IF total<>3 THEN RAISE EXCEPTION 'Former member got reminder'; END IF;

 INSERT INTO public.group_roles(group_id,user_id,role) VALUES(gid,uid,'member');
 INSERT INTO public.drafts(group_id,status,pick_order,current_idx,game_ids,picks) VALUES(gid,'open',ARRAY[uid],0,'{}','[]');
 PERFORM public.send_due_draft_reminders(clock + interval '175 minutes');
 SELECT count(*) INTO total FROM public.notifications WHERE group_id=gid;
 IF total<>3 THEN RAISE EXCEPTION 'Active draft sent pre-start reminder'; END IF;
 RAISE NOTICE 'Draft reminder timing, deduplication, reschedule, cancellation and membership checks passed';
END $$;
ROLLBACK;