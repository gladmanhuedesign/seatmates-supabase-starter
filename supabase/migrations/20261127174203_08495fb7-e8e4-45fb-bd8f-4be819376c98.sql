ALTER TABLE public.conversations ADD COLUMN direct_key text;
ALTER TABLE public.conversations DROP CONSTRAINT conversations_kind_check;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_kind_check CHECK (kind IN ('group', 'offer', 'direct', 'custom'));
ALTER TABLE public.conversations DROP CONSTRAINT conversations_direct_kind_check;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_direct_kind_check CHECK (
  (kind = 'direct' AND ((handoff_id IS NOT NULL AND direct_key IS NULL) OR (handoff_id IS NULL AND direct_key IS NOT NULL)))
  OR (kind <> 'direct' AND handoff_id IS NULL AND direct_key IS NULL)
);
CREATE UNIQUE INDEX conversations_direct_key_unique ON public.conversations (group_id, direct_key) WHERE kind = 'direct' AND direct_key IS NOT NULL;

CREATE TABLE public.conversation_participants (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX conversation_participants_user_idx ON public.conversation_participants (user_id, conversation_id);
GRANT ALL ON public.conversation_participants TO service_role;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;