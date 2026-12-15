# Circle Friends Phase 3 native contract

Use the existing Supabase client with the signed-in person's session: `supabase.rpc(name, args)`. All public RPCs below use `auth.uid()`, validate access themselves, and deny anonymous callers. Never call `_for` helpers from native; those are service-role-only emulation helpers.

## Friends

- `friend_offer(p_offer_id uuid)`: existing offer item, now with nullable `handoff`.
- `friend_home()`: `offers_for_you`, `your_games`, `past`, `unread_notifications`; each list contains offer items.
- `friend_mark_paid(p_handoff_id uuid, p_app text)`: `{status}`. App is exactly `Venmo`, `Cash App`, `Zelle`, `PayPal`, `Apple Cash`, or `Other`.
- `friend_confirm_received(p_handoff_id uuid)`: `{status}`.
- `friend_thread(p_offer_id uuid, p_before timestamptz default null)`: thread object below. A first-page read marks the caller's thread read.
- `friend_send_message(p_offer_id uuid, p_body text)`: `{message_id, conversation_id}`; trims and accepts 1–1000 characters, and respects blocks/mutes.
- `friend_threads()`: array of `{conversation_id, offer_id, group_name, holder, last_message, last_message_at, unread}` sorted newest first.
- `friend_set_thread_muted(p_offer_id uuid, p_muted boolean)`: `{muted}`.

Existing linking, claim/pass and notification RPCs remain unchanged in signature.

### Offer item

`offer_id`, `status`, `my_answer`, `can_respond`, `game` (`team`, `opponent`, `opponent_logo`, `starts_at`, `venue`), `seat_package` (`section`, `row`, `extras`), `seats`, `price_cents`, `note`, `group_name`, `offered_by` (`full_name`, `avatar_url`, `avatar_path`), and `handoff`.

`handoff`: `id`, `status`, `amount_cents`, `pay_deadline`, `app_used`, `paid_at`, `confirmed_at`, `tickets_sent_at`, `received_at`, `payment_handles` (`venmo`, `cashapp`, `paypal`, `zelle`, nullable).

Payment handles are present only for this caller's awarded, priced, still-active handoff. “Paid game” means a game with a nonzero price, not already-paid: the buyer needs the handle before paying. Free/unawarded/finished/lapsed games expose no handle. No member email/phone, roster, other contacts or claimant list is returned.

Status steps: `awaiting_payment` → `payment_sent` → `awaiting_transfer` → `transferred` → `complete`. Free games start at `awaiting_transfer`. Unpaid awards may become `lapsed` and reopen the offer.

### Thread object

`conversation_id`, `offer_id`, `group_name`, `holder` (`user_id`, `full_name`, `avatar_url`, `avatar_path`), `messages` (30 newest first; each `id`, `sender_id`, `kind`, `body`, `created_at`), `has_older`, `muted`, `unread`, `blocked_by_me`, `blocked_by_them`.

Older pages use the oldest returned `created_at` as `p_before`. Private friend messages receive unique per-thread timestamps under a lock, so timestamp boundaries do not skip new messages. The web's generic chat cursor also uses message ID.

## Holders

The native app cannot directly read locked group/chat tables. Call these RPCs with the holder's own session:

- `holder_friend_claimants(p_offer_id uuid)`: array of `{contact_id, friend_user_id, full_name, claimed_at}`. Only the offering holder can read it. Label each item `(friend)`.
- `holder_award_friend(p_offer_id uuid, p_contact_id uuid)`: `{handoff_id, status}`. Works for linked and unregistered claimants; only the holder, never another group admin, can award a friend.
- `holder_friend_step(p_handoff_id uuid, p_action text, p_app text default null)`: `{status}`. Actions: `confirm_paid`, `deny_paid`, `tickets_sent`; `record_paid` and `record_received` are only for unregistered contacts. `record_paid` uses the same six app values above.
- `holder_friend_history()`: array of `{handoff_id, offer_id, friend_name, friend_user_id, friend_contact_id, status, amount_cents, app_used, paid_at, confirmed_at, pay_deadline, tickets_sent_at, received_at}`; holder's own handoffs only.
- `holder_friend_thread(p_offer_id uuid, p_friend_user_id uuid, p_before timestamptz default null)`: thread object plus `friend` (`user_id`, `full_name`, `avatar_url`, `avatar_path`); read/unread/mute/block fields belong to the holder. This never marks the friend's messages read.
- `holder_send_friend_message(p_offer_id uuid, p_friend_user_id uuid, p_body text)`: `{message_id, conversation_id}`.

`given_to_friend` is stored on handoffs. Linked recipients use `friend_user_id` (also `buyer_id`). Unregistered recipients use `friend_contact_id`, with `buyer_id = null`; a contact ID is deliberately not placed into a profile foreign key. A name snapshot survives contact removal. Seats never move and payments never enter the group ledger.

Existing member actions remain TanStack server functions; no general member-native API was found in this project. These purpose-specific RPCs provide the new native holder actions without weakening group table access.

## Delivery setup still required

The event receiver is `POST https://rowbird.app/api/public/circle-events` and requires `x-rowbird-webhook-secret` matching `CIRCLE_EVENT_WEBHOOK_SECRET` saved in this project.

After publishing, configure two Supabase Database Webhooks:

1. `public.notifications`: INSERT.
2. `public.handoffs`: INSERT and UPDATE (for unregistered-contact delivery only; linked recipients use the notifications webhook).

Use the endpoint above, POST, and the shared-secret header. Copy the value from the secure secret form into the webhook configuration; never put it in app code. Events are re-read from stored rows; the request cannot choose a recipient or email text. Native claims/awards/chat and unattended reminder/expiry emails depend on these webhooks. Web actions also send their event emails directly using the same idempotency key.

Email uses the registered `circle-event` React Email template, the existing sender, managed suppression and existing per-type profile preferences. SMS requires Telnyx keys (not currently configured); only verified account phones receive new account-event texts, with `Reply STOP`. Unregistered contacts keep their original contact addresses and claim link.

The existing once-a-minute SQL check also reconciles unpaid friend awards, emits a reminder within 30 minutes of the deadline, and expires open offers when their game starts. No additional polling job or email queue was added. Recurring checks still use database resources; maximum normal clock delay is one minute.

Private reports are saved but never exposed in group-admin reports. A dedicated private-report review UI is not included. For private uploaded photos, native calls `POST https://rowbird.app/api/public/friend-avatar` with `Authorization: Bearer <the caller's Supabase access token>` and JSON `{offerId}` for the offering holder's photo, or `{offerId, friendUserId}` for a holder to fetch the invited friend's photo. It returns `{avatar_url}` (a signed URL or null), with independent recipient/holder authorization. No arbitrary storage path is accepted.
