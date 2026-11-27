# Seatmates v1: the core loop (web app)

A phone-first web app that runs a shared season-ticket package after the split: who holds each game, can't-go offers to the right people in order, payment and transfer handoffs, and a ledger. Pilot sport is baseball. Backed by your Supabase project.

## What gets built (in order)

1. **Sign-in by phone and text code.** Supabase sends each code to the app, and the app texts it through Telnyx. People add their profile: name, photo, an email for ticket transfers, and Venmo, Cash App, PayPal and Zelle handles.
2. **Groups and roles.** Create a group and invite people by link. Each person has a role per group (owner, admin, member, friend). One person can belong to many groups.
3. **Team schedules.** Home schedules come from API-Sports and are stored in the database. A daily resync updates moved or postponed games, and members see a "game moved" note.
4. **Season setup.** The admin picks the team and season, so its home games load. They enter the package (section, row, seats, extras), each member's share, the season cost and each member's dues.
5. **Manual split.** The admin assigns each game, or some of its seats, to a member from the calendar.
6. **Calendar and My Games.** The season calendar and list, colored by holder and filterable. My Games shows the next game first.
7. **Circles.** Each member has their own circles (inner and outer), and the group has shared outer circles. Default offer order: the holder's inner circle, then group members, then the group's outer circles. The holder can change the order per offer.
8. **Can't-go offers.** The holder offers some or all of their seats, with a price (or free) and a note. The offer goes out tier by tier, with a response window per tier (24 hours by default, shorter near game day). People tap "I want it". Then either the holder or admin awards it, or the first to claim gets it. The holder can pull the offer back before the award. When nothing has been claimed close to game day, the holder gets a prompt: "Sell, give away, or keep?"
9. **Handoff.**
   - The buyer sees the seller's payment buttons, with the amount filled in, plus copy-and-steps instructions for Zelle.
   - The buyer taps "I sent it"; the seller taps "Got it" or "Haven't received it".
   - A payment timer runs: 4 hours by default, 1 hour within a day of the game. When it runs out, the award lapses.
   - The ticket holder sees the buyer's email with a copy button and "Open Ticketmaster", then taps "Transferred". The buyer taps "Got them".
   - Free games skip payment, and the owner can override any stuck step.
10. **Ledger.** Season dues per member, what each has paid, and every game payment, logged automatically from completed handoffs.
11. **Friend home and web claim page.** Friends get a simpler home screen: Games offered to you, My tickets, Settings. Offer texts carry a link to a claim page where friends can view, claim and pay.

```text
Offer -> tier 1 -> tier 2 -> tier 3 -> (unclaimed: sell / give / keep)
        claim -> award -> paid -> confirmed -> transferred -> accepted
                 (free: award -> transferred -> accepted)
```

## Privacy rules
- Payment handles and transfer emails are shown only to the other person in an active handoff.
- Phone numbers are never shown to other users.
- Each group's data is visible only to its members. Friends see only offers that reached them.

## Not in this build
Live draft, auto-draft and auto-split, trades, chat (group, offer threads, direct messages), push notifications, Help me sell, calendar export, CSV export.

## What you'll need to provide
- **Telnyx:** an API key and a sending number. US texting also needs 10DLC registration, which can take days, so start early.
- **API-Sports:** an API key for the baseball schedule.
- **Supabase:** in your Supabase dashboard, turn on phone sign-in and point its "Send SMS" hook at the app's URL (I'll give you the exact URL and steps).

## Technical details
- Stack: TanStack Start, Supabase Auth (phone OTP), Postgres with row-level security, and server functions for business logic.
- **SMS:** a Supabase Send SMS Hook calls a server route. The route verifies the hook's signature and sends the code through the Telnyx Messages API. Secrets: TELNYX_API_KEY, TELNYX_FROM_NUMBER, SEND_SMS_HOOK_SECRET. The same Telnyx sender is used for offer texts to friends.
- **Schedules:** server code calls API-Sports baseball (v1.baseball.api-sports.io, x-apisports-key header; secret APISPORTS_KEY) and upserts teams and games by external id. A pg_cron job runs once a day and calls a signed resync route. Moved games update their date and time and set a moved flag; holders are kept.
- **Tables:** profiles, payment_handles, groups, group_members (role stored per group, checked through a security-definer helper), packages, team_games (shared schedule), group_games, seat_holdings (game, seat, holder), circles, circle_members, offers, offer_tiers, claims, handoffs, ledger_entries, dues.
- **Timers:** offer tiers and payment windows store deadlines. A cron job every 15 minutes (96 runs a day) advances tiers and lapses expired awards, and every user action re-checks deadlines too. Offers and handoffs are state machines enforced in server functions, so a step can't be skipped or repeated.
- **Payment links:** Venmo deep link with a web fallback, cash.app/$tag/amount, paypal.me/user/amount, and Zelle copy.
- Tests cover tier ordering, deadline shortening, award lapse, free-game skip, seat-split accounting and ledger entries.

## Open items (sensible defaults until you decide)
- Season dues are split by share up front.
- Offer prices are not capped; a note explains resale rules.
- Playoff games are left unassigned for the admin to split later.
