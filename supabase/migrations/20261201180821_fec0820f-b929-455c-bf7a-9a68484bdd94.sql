CREATE TABLE public.offer_contact_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES public.circle_contacts(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  sent_via text[] NOT NULL DEFAULT '{}',
  viewed_at timestamptz,
  claimed_at timestamptz,
  passed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (offer_id, contact_id)
);
GRANT ALL ON public.offer_contact_invites TO service_role;
ALTER TABLE public.offer_contact_invites ENABLE ROW LEVEL SECURITY;
CREATE INDEX offer_contact_invites_contact_idx ON public.offer_contact_invites(contact_id);
CREATE INDEX circle_contacts_owner_idx ON public.circle_contacts(owner_user_id);
CREATE INDEX circle_contacts_user_idx ON public.circle_contacts(user_id);