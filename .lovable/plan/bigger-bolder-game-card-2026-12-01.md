# Bigger, bolder game card

## What changes
- **Size:** the game card that opens from the group list or calendar fills at least 75% of the screen height and up to almost the full screen, wider on desktop (about 3xl). The content area scrolls and the action buttons stay pinned at the bottom.
- **Header:** a full-width photo banner with a dark fade. Over the photo it shows both teams, each with its color badge ("Away @ Home" with a large badge for each team), then the date, time and group name. The photo credit sits small at the bottom of the banner.
- **Photo:** an inside-the-stadium photo when Wikimedia Commons has one. Otherwise it uses the outside photo the group page already shows. Photos use the same 30-day cache.
- **Your answer:** the Can't go / Neutral / Really want control stays as it is.
- **Group answers (new):** a list of every other member, each with an avatar and a red "Can't go" or green "Really want" tag, or "No answer". Every group member can see this, as on the trade screen.
- **Seats:** the seat-holder grid stays.
- **Actions (pinned):** on your own future seats, "Offer it up" and "Trade it". On someone else's seats, "Request to trade" (opens the trade screen with that game selected). Links to existing offers stay.

## Technical details
- `getGroup` in `src/lib/groups.functions.ts`: return `memberPrefs` for every member, not just admins. The same values are already shown in `trades.functions.ts`. Keep membership checks. Update the AGENTS.md privacy rule: members can now see each other's game answers in the group view and on the trade screen.
- `src/lib/stadium-photo.server.ts`: add `findStadiumInteriorPhoto(venue)`. It searches the venue's Commons category or file search for interior keywords ("interior", "inside", "court", "rink", "field", "seating bowl"), picks the first good landscape image, and returns null otherwise. Cache the result per team in the existing stadium-photo cache under a separate key. A new server function `getStadiumInteriorPhoto` falls back to `findStadiumPhoto`.
- New `src/components/game-detail-sheet.tsx` replaces `GameSheet` in `g.$groupId.tsx`. It uses `SheetContent side="bottom"` with `h-[85vh] min-h-[75vh] max-w-3xl flex flex-col`, a scrollable body and a sticky footer. Badges come from `TeamBadge` with `colorsFromRow`. The away team's colors come from the existing team-colors catalog.
- Actions navigate to the existing `/g/$groupId/offer/$gameId` and `/g/$groupId/trades/new` routes, with the same preselect search params as the list's quick actions.
- Tests: the interior-photo fallback chooses the outside photo when no interior photo is found, and the group read returns members' answers to non-admin members.
