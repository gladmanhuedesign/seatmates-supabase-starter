CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  kind text NOT NULL,
  offer_id uuid REFERENCES public.offers(id) ON DELETE CASCADE,
  handoff_id uuid REFERENCES public.handoffs(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conversations_kind_check CHECK (kind IN ('group', 'offer', 'direct')),
  CONSTRAINT conversations_offer_kind_check CHECK ((kind = 'offer' AND offer_id IS NOT NULL AND handoff_id IS NULL) OR (kind <> 'offer' AND offer_id IS NULL)),
  CONSTRAINT conversations_direct_kind_check CHECK ((kind = 'direct' AND handoff_id IS NOT NULL) OR (kind <> 'direct' AND handoff_id IS NULL))
);
CREATE UNIQUE INDEX conversations_group_unique ON public.conversations (group_id) WHERE kind = 'group';
CREATE UNIQUE INDEX conversations_offer_unique ON public.conversations (offer_id) WHERE kind = 'offer';
CREATE UNIQUE INDEX conversations_handoff_unique ON public.conversations (handoff_id) WHERE kind = 'direct';
GRANT ALL ON public.conversations TO service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'user',
  body text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_messages_kind_check CHECK (kind IN ('user', 'system'))
);
CREATE INDEX chat_messages_conversation_idx ON public.chat_messages (conversation_id, created_at);
CREATE INDEX chat_messages_sender_idx ON public.chat_messages (sender_id);
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.chat_settings (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  muted boolean NOT NULL DEFAULT false,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX chat_settings_user_idx ON public.chat_settings (user_id);
GRANT ALL ON public.chat_settings TO service_role;
ALTER TABLE public.chat_settings ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER chat_settings_updated BEFORE UPDATE ON public.chat_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.message_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL,
  details text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open',
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, reporter_id),
  CONSTRAINT message_reports_status_check CHECK (status IN ('open', 'resolved'))
);
CREATE INDEX message_reports_message_idx ON public.message_reports (message_id);
GRANT ALL ON public.message_reports TO service_role;
ALTER TABLE public.message_reports ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_blocks (
  blocker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT user_blocks_self_check CHECK (blocker_id <> blocked_id)
);
CREATE INDEX user_blocks_blocked_idx ON public.user_blocks (blocked_id);
GRANT ALL ON public.user_blocks TO service_role;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  proposer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  cash_cents integer NOT NULL DEFAULT 0,
  cash_from uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  note text NOT NULL DEFAULT '',
  counter_of uuid REFERENCES public.trades(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trades_people_check CHECK (proposer_id <> recipient_id),
  CONSTRAINT trades_status_check CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled', 'countered')),
  CONSTRAINT trades_cash_check CHECK (cash_cents >= 0 AND ((cash_cents = 0 AND cash_from IS NULL) OR (cash_cents > 0 AND cash_from IN (proposer_id, recipient_id))))
);
CREATE INDEX trades_group_idx ON public.trades (group_id, status, created_at);
CREATE INDEX trades_proposer_idx ON public.trades (proposer_id);
CREATE INDEX trades_recipient_idx ON public.trades (recipient_id, status);
GRANT ALL ON public.trades TO service_role;
ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trades_updated BEFORE UPDATE ON public.trades FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.trade_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trade_id uuid NOT NULL REFERENCES public.trades(id) ON DELETE CASCADE,
  team_game_id uuid NOT NULL REFERENCES public.team_games(id) ON DELETE CASCADE,
  holder_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seats text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trade_id, team_game_id, holder_id),
  CONSTRAINT trade_items_seats_check CHECK (array_length(seats, 1) > 0)
);
CREATE INDEX trade_items_game_idx ON public.trade_items (team_game_id);
GRANT ALL ON public.trade_items TO service_role;
ALTER TABLE public.trade_items ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.trade_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  team_game_id uuid NOT NULL REFERENCES public.team_games(id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trade_posts_status_check CHECK (status IN ('open', 'closed'))
);
CREATE INDEX trade_posts_group_idx ON public.trade_posts (group_id, status, created_at);
CREATE INDEX trade_posts_user_idx ON public.trade_posts (user_id);
GRANT ALL ON public.trade_posts TO service_role;
ALTER TABLE public.trade_posts ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trade_posts_updated BEFORE UPDATE ON public.trade_posts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.accept_trade(p_trade_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.trades%ROWTYPE;
  item RECORD;
  target_id uuid;
  held_count integer;
BEGIN
  SELECT * INTO t FROM public.trades WHERE id = p_trade_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trade not found';
  END IF;
  IF t.status <> 'pending' THEN
    RAISE EXCEPTION 'This trade has already been answered';
  END IF;
  IF t.recipient_id <> p_user_id THEN
    RAISE EXCEPTION 'Only the recipient can accept this trade';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.group_roles
    WHERE group_id = t.group_id AND user_id = p_user_id AND role IN ('owner', 'admin', 'member')
  ) THEN
    RAISE EXCEPTION 'You are not a member of this group';
  END IF;

  FOR item IN SELECT * FROM public.trade_items WHERE trade_id = t.id LOOP
    IF EXISTS (
      SELECT 1 FROM public.offers o
      WHERE o.group_id = t.group_id
        AND o.team_game_id = item.team_game_id
        AND o.status IN ('open', 'awarded')
        AND o.seats && item.seats
    ) THEN
      RAISE EXCEPTION 'A game in this trade has an active offer. Finish or withdraw it first.';
    END IF;
    SELECT count(*) INTO held_count
    FROM public.seat_holdings h
    WHERE h.group_id = t.group_id
      AND h.team_game_id = item.team_game_id
      AND h.holder_id = item.holder_id
      AND h.seat = ANY(item.seats);
    IF held_count <> array_length(item.seats, 1) THEN
      RAISE EXCEPTION 'The games or seats have changed since this was proposed. Ask for a new trade.';
    END IF;
  END LOOP;

  FOR item IN SELECT * FROM public.trade_items WHERE trade_id = t.id LOOP
    target_id := CASE WHEN item.holder_id = t.proposer_id THEN t.recipient_id ELSE t.proposer_id END;
    UPDATE public.seat_holdings
    SET holder_id = target_id
    WHERE group_id = t.group_id
      AND team_game_id = item.team_game_id
      AND holder_id = item.holder_id
      AND seat = ANY(item.seats);
  END LOOP;

  UPDATE public.trades
  SET status = 'accepted', accepted_at = now()
  WHERE id = t.id;

  UPDATE public.trades other
  SET status = 'cancelled'
  WHERE other.status = 'pending'
    AND other.id <> t.id
    AND (other.proposer_id IN (t.proposer_id, t.recipient_id) OR other.recipient_id IN (t.proposer_id, t.recipient_id))
    AND EXISTS (
      SELECT 1
      FROM public.trade_items old_item
      JOIN public.trade_items new_item
        ON old_item.team_game_id = new_item.team_game_id
       AND old_item.holder_id = new_item.holder_id
       AND old_item.seats && new_item.seats
      WHERE old_item.trade_id = other.id AND new_item.trade_id = t.id
    );

  UPDATE public.trade_posts post
  SET status = 'closed'
  WHERE post.group_id = t.group_id AND post.status = 'open'
    AND EXISTS (
      SELECT 1 FROM public.trade_items moved
      WHERE moved.trade_id = t.id
        AND moved.team_game_id = post.team_game_id
        AND moved.holder_id = post.user_id
    );
END;
$$;
REVOKE ALL ON FUNCTION public.accept_trade(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_trade(uuid, uuid) TO service_role;