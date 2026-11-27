CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  avatar_url text,
  transfer_email text,
  venmo text, cashapp text, paypal text, zelle text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own profile read" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TRIGGER profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN INSERT INTO public.profiles (id) VALUES (NEW.id) ON CONFLICT DO NOTHING; RETURN NEW; END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id integer NOT NULL,
  league_id integer NOT NULL,
  season text NOT NULL,
  name text NOT NULL,
  logo text,
  games_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (external_id, league_id, season)
);
GRANT SELECT ON public.teams TO authenticated;
GRANT ALL ON public.teams TO service_role;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in read teams" ON public.teams FOR SELECT TO authenticated USING (true);

CREATE TABLE public.team_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id integer NOT NULL UNIQUE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  previous_starts_at timestamptz,
  moved_at timestamptz,
  opponent_name text NOT NULL,
  opponent_logo text,
  status text NOT NULL DEFAULT 'scheduled',
  game_type text NOT NULL DEFAULT 'regular',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX team_games_team_idx ON public.team_games (team_id, starts_at);
GRANT SELECT ON public.team_games TO authenticated;
GRANT ALL ON public.team_games TO service_role;
ALTER TABLE public.team_games ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in read games" ON public.team_games FOR SELECT TO authenticated USING (true);
CREATE TRIGGER team_games_updated BEFORE UPDATE ON public.team_games FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  season text NOT NULL,
  cost_cents integer NOT NULL DEFAULT 0,
  tier_hours integer NOT NULL DEFAULT 24,
  payment_hours integer NOT NULL DEFAULT 4,
  transfers_by text NOT NULL DEFAULT 'owner',
  member_code text NOT NULL UNIQUE,
  friend_code text NOT NULL UNIQUE,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER groups_updated BEFORE UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  share_weight numeric NOT NULL DEFAULT 0,
  dues_cents integer NOT NULL DEFAULT 0,
  color integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);
CREATE INDEX group_members_user_idx ON public.group_members (user_id);

CREATE TYPE public.group_role AS ENUM ('owner', 'admin', 'member', 'friend');
CREATE TABLE public.group_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.group_role NOT NULL,
  UNIQUE (group_id, user_id, role)
);
CREATE INDEX group_roles_user_idx ON public.group_roles (user_id);

CREATE TABLE public.packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL UNIQUE REFERENCES public.groups(id) ON DELETE CASCADE,
  section text NOT NULL DEFAULT '',
  row_label text NOT NULL DEFAULT '',
  seats text[] NOT NULL DEFAULT '{}',
  extras text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.seat_holdings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  team_game_id uuid NOT NULL REFERENCES public.team_games(id) ON DELETE CASCADE,
  seat text NOT NULL,
  holder_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, team_game_id, seat)
);
CREATE INDEX seat_holdings_game_idx ON public.seat_holdings (team_game_id);
CREATE INDEX seat_holdings_holder_idx ON public.seat_holdings (holder_id);

CREATE TABLE public.circles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  owner_user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'outer',
  rank integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX circles_group_idx ON public.circles (group_id);
CREATE INDEX circles_owner_idx ON public.circles (owner_user_id);

CREATE TABLE public.circle_members (
  circle_id uuid NOT NULL REFERENCES public.circles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  PRIMARY KEY (circle_id, user_id)
);
CREATE INDEX circle_members_user_idx ON public.circle_members (user_id);

CREATE TABLE public.offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  team_game_id uuid NOT NULL REFERENCES public.team_games(id) ON DELETE CASCADE,
  holder_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seats text[] NOT NULL,
  price_cents integer NOT NULL DEFAULT 0,
  note text NOT NULL DEFAULT '',
  claim_rule text NOT NULL DEFAULT 'award',
  status text NOT NULL DEFAULT 'open',
  current_tier integer NOT NULL DEFAULT 0,
  tier_deadline timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX offers_group_idx ON public.offers (group_id, status);
CREATE INDEX offers_game_idx ON public.offers (team_game_id);
CREATE INDEX offers_holder_idx ON public.offers (holder_id);
CREATE TRIGGER offers_updated BEFORE UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.offer_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  idx integer NOT NULL,
  label text NOT NULL,
  user_ids uuid[] NOT NULL DEFAULT '{}',
  opened_at timestamptz,
  UNIQUE (offer_id, idx)
);
CREATE INDEX offer_tiers_users_idx ON public.offer_tiers USING gin (user_ids);

CREATE TABLE public.claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (offer_id, user_id)
);
CREATE INDEX claims_user_idx ON public.claims (user_id);

CREATE TABLE public.handoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_cents integer NOT NULL DEFAULT 0,
  app_used text,
  status text NOT NULL,
  pay_deadline timestamptz,
  payment_disputed boolean NOT NULL DEFAULT false,
  paid_marked_at timestamptz, confirmed_at timestamptz, transferred_at timestamptz, accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX handoffs_offer_idx ON public.handoffs (offer_id);
CREATE INDEX handoffs_group_idx ON public.handoffs (group_id);
CREATE INDEX handoffs_buyer_idx ON public.handoffs (buyer_id);
CREATE INDEX handoffs_seller_idx ON public.handoffs (seller_id);
CREATE INDEX handoffs_sender_idx ON public.handoffs (sender_id);
CREATE TRIGGER handoffs_updated BEFORE UPDATE ON public.handoffs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  from_user uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  to_user uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount_cents integer NOT NULL,
  reason text NOT NULL,
  app_used text,
  note text NOT NULL DEFAULT '',
  handoff_id uuid REFERENCES public.handoffs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ledger_group_idx ON public.ledger_entries (group_id, created_at);
CREATE INDEX ledger_handoff_idx ON public.ledger_entries (handoff_id);
CREATE INDEX ledger_from_idx ON public.ledger_entries (from_user);
CREATE INDEX ledger_to_idx ON public.ledger_entries (to_user);

-- Server-only tables: the app's server checks membership and roles before every read and write.
GRANT ALL ON public.groups, public.group_members, public.group_roles, public.packages, public.seat_holdings,
  public.circles, public.circle_members, public.offers, public.offer_tiers, public.claims, public.handoffs,
  public.ledger_entries TO service_role;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seat_holdings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.handoffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;