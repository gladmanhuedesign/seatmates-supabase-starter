# Offer or trade: one button, three choices

## Screens

```text
Your game card / detail sheet / home card
  [Offer or trade]  (or [Manage] when the game already has a status)
        |
        v
  Sheet (bottom sheet on phones)
  ┌──────────────────────────────┐
  │ Someone can have it          │ -> existing full-page offer flow (free or price + note)
  │ Open to trades               │ -> "Looking for" quick picks + note -> board post
  │ Swap for a specific game     │ -> existing trade composer, this game on your side
  └──────────────────────────────┘
```

- **Choice sheet** (new, shared): used by the game detail sheet, the games list and the home feed card. On your own future games it replaces "Offer it up" and "Trade it".
- **Open to trades form** (inside the sheet): quick picks are Any game, Any weekend game, A specific opponent (picked from the schedule) and A game in [month], plus an optional note. Posting creates a board post. Only group members can see it.
- **Switch prompt**: picking a different choice while the game already has a status asks first ("This game is open to trades. Close that and offer it up instead?"). If you confirm, the old status closes and the new one starts.
- **Manage**: when the game has a status, the button reads "Manage" and opens what's already running, with Edit and Cancel. For an offer, that's the offer page. For a board post, it's the post form with Edit and Close. For a pending swap, it's the trade page with Cancel.
- **Status pill** on game cards, the detail sheet and calendar days:
  - "Up for grabs" when there's an open offer.
  - "Open to trades" when there's a board post.
  - "Swap proposed" when there's a pending proposal. Only the two people in the swap and admins see who it's with.
- **Responding to a post**: other members see "[Name] is open to trades: Looking for …" in the game sheet and on the Trades board. "Propose a trade" opens the composer with that game on the receiving side. On your side, your games that fit what they're looking for come first, under "Matches what they want".
- **Someone else's future game**: add an "Ask to swap" button next to the existing Request action. It opens the composer with their game on the receiving side.
- **Copy**:
  - FAQ and Help answers describe the three choices.
  - The Features line changes to describe the three choices.
  - In the "game in 2 days" email (that's where the line actually lives, not in the handoff email), the line becomes "Can't go after all? Offer it to someone else."

## Rules

- **One status per game**: a game can have only one of an open offer, an open board post or a pending proposal it's part of. The server enforces this on create. The switch closes the old status in the same request as starting the new one.
- **When a trade is accepted**:
  - Any open board post for the traded games closes.
  - Other pending proposals that include those games are declined.
  - Each of those proposers gets a "This game was traded" notification.
- **Notifications**: every new proposal notifies the post's holder, reusing the existing trade-proposed notification and email.
- **Nudge**: if a post is still open 4 days before game time with no accepted trade, the holder gets one notification: "No trade yet for [opponent] on [date]. Want to offer it up instead?" Tapping it opens the choice sheet on that game, ready to switch to "Someone can have it". It's sent once per post.
- **Visibility**: board posts are returned only to group members (not to people with the friend role, and not on claim/circle-contact pages). All existing membership, ownership and conflict checks stay.

## Database changes

Changes to `trade_posts`:
- Add `looking_for` (jsonb, optional): the quick pick (any, weekend, opponent name, or month) for match ranking.
- Add `nudged_at` (timestamptz, optional): marks the one-time nudge as sent.

New database pieces:
- A partial unique index: one open post per game per holder.
- Extend `accept_trade` so it closes open posts and declines overlapping pending trades in the same transaction. The server function then sends the "traded" notifications.
- Nudge job: a new hourly SQL job, 24 runs a day, at a spread-out minute. It finds open posts within 4 days of game time with `nudged_at` empty, writes the notification and sets `nudged_at`. Using the existing notification event key keeps it from sending twice.

No new tables. Existing offers, trades and posts are kept as they are.

## Technical details

- New `src/lib/game-status.ts` (pure): `gameState(game, offers, posts, trades)` returns `offer | post | swap | none`, plus `matchesLookingFor(game, lookingFor)`.
- New `src/lib/game-actions.functions.ts`: `startGameAction({ gameId, kind, replace })` validates ownership and the current status. It returns `conflict` with the current status unless `replace` is set, and when it is, it cancels the offer, closes the post or cancels the pending trade first.
- `createTradePost` and `proposeTrade` (in `buildTradeItems`) and offer creation all call the shared status check.
- `getGroup`/`getHome` include post status, and include the swap counterparty only for the parties and admins.
- New `OfferOrTradeSheet` component used in `game-detail-sheet.tsx`, `g.$groupId_.games.tsx` and `home-feed.tsx`. The calendar adds the pill.
- The trade composer gets a `post` search param to rank matches.

## Tests

- `game-status.test.ts`: the one-status rule (each pair conflicts, and replacing works), plus matching for the quick picks.
- An access test: board posts are left out of responses for the friend role and for circle-contact/claim views.
