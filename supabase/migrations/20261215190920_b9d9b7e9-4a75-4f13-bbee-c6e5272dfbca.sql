CREATE OR REPLACE FUNCTION public.friend_message_timestamp() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c conversations%ROWTYPE; newest timestamptz;
BEGIN
 SELECT * INTO c FROM conversations WHERE id=NEW.conversation_id;
 IF c.kind<>'friend' THEN RETURN NEW; END IF;
 PERFORM 1 FROM conversations WHERE id=c.id FOR UPDATE;
 SELECT max(created_at) INTO newest FROM chat_messages WHERE conversation_id=c.id;
 NEW.created_at:=greatest(clock_timestamp(),coalesce(newest+interval '1 microsecond','epoch'::timestamptz));
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.friend_message_timestamp() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER friend_message_timestamp BEFORE INSERT ON public.chat_messages FOR EACH ROW EXECUTE FUNCTION public.friend_message_timestamp();