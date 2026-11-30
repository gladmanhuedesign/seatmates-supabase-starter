ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS event_key text;
CREATE UNIQUE INDEX IF NOT EXISTS notifications_event_key_unique ON public.notifications(event_key) WHERE event_key IS NOT NULL;

CREATE OR REPLACE FUNCTION public.draft_reminder_stage(p_start timestamptz, p_now timestamptz)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT CASE WHEN p_start > p_now AND p_start <= p_now + interval '5 minutes' THEN 'soon'
 WHEN p_start > p_now + interval '5 minutes' AND p_start <= p_now + interval '1 hour' THEN 'hour' ELSE NULL END
$$;
REVOKE ALL ON FUNCTION public.draft_reminder_stage(timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.draft_reminder_stage(timestamptz,timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.send_due_draft_reminders(p_now timestamptz DEFAULT now())
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 INSERT INTO public.notifications(user_id,group_id,kind,title,body,link,event_key)
 SELECT m.user_id,g.id,'group',
 CASE WHEN public.draft_reminder_stage(g.draft_scheduled_at,p_now)='hour' THEN 'Your draft starts in one hour' ELSE 'Your draft is about to start' END,
 g.name || CASE WHEN public.draft_reminder_stage(g.draft_scheduled_at,p_now)='hour' THEN ' · Join the draft room before your scheduled start.' ELSE ' · Your scheduled draft starts in five minutes or less.' END,
 '/g/'||g.id||'/draft',
 'draft-reminder:'||g.id||':'||extract(epoch FROM g.draft_scheduled_at)::text||':'||public.draft_reminder_stage(g.draft_scheduled_at,p_now)||':'||m.user_id
 FROM public.groups g JOIN public.group_members m ON m.group_id=g.id AND m.share_weight>0
 WHERE g.assign_method='draft' AND public.draft_reminder_stage(g.draft_scheduled_at,p_now) IS NOT NULL
 AND NOT EXISTS(SELECT 1 FROM public.drafts d WHERE d.group_id=g.id AND d.status IN('open','complete'))
 AND EXISTS(SELECT 1 FROM public.group_roles r WHERE r.group_id=g.id AND r.user_id=m.user_id AND r.role IN('owner','admin','member'))
 ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING;
$$;
REVOKE ALL ON FUNCTION public.send_due_draft_reminders(timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.send_due_draft_reminders(timestamptz) TO service_role;

DO $$ DECLARE definition text; BEGIN
 definition := pg_get_functiondef('public.tick_scheduled_drafts()'::regprocedure);
 IF position('PERFORM public.send_due_draft_reminders();' IN definition)=0 THEN
  definition := replace(definition,E'BEGIN\n FOR g IN',E'BEGIN\n PERFORM public.send_due_draft_reminders();\n FOR g IN');
  IF position('PERFORM public.send_due_draft_reminders();' IN definition)=0 THEN RAISE EXCEPTION 'Cannot locate scheduled draft function body'; END IF;
  EXECUTE definition;
 END IF;
END $$;