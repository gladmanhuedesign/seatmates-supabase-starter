# Faster game details and group pages

## What I found
Opening a game loads the full group record first, and that one request does a lot before it answers:
- About 12 database trips one after another: the group, an "is the schedule fresh?" check, an offer check, then the main batch, invites, trade holds, member names, photo links, the draft status and opponent colors.
- Expired offers and payment windows are checked on every open, each with more trips.
- About once a day per team, the first visitor waits while the whole league schedule downloads.
- The app treats the group record as out of date right away, so every game you open loads it all again, even if you just saw it.
- Nothing starts loading until you tap.

## The fix, in order
1. **Measure first.** Add timing logs to the group load so we can see which step costs the most, then confirm with real numbers before and after.
2. **Reuse what's loaded.** Keep group data fresh for about 30 seconds, so opening a second game, or going back and forth, is instant. Any change (offer, trade, preference) still refreshes it right away.
3. **Start loading early.** On Home and My Tickets, begin loading a group's details when a game row is pointed at or touched, so the panel is usually ready by the time it opens.
4. **Run the database steps together.** Group the independent trips (invites, trade holds, draft status, opponent colors, member names) into one parallel batch instead of a chain.
5. **Move slow chores off the critical path.**
   - Schedule refresh: still triggered by a visit, but it runs in the background after the page answers (with the admin Resync button unchanged).
   - Offer and payment-window checks: run alongside the main reads instead of before them.

## Technical details
- `getGroup` in `src/lib/groups.functions.ts`: wrap steps in timing logs; merge the sequential `group_invites`, `trade_reservations`, `profileNames`, `drafts` and opponent `teams` reads into the main `Promise.all`; start `tickGroupOffers` in parallel with the reads (any status change is reflected on the next load).
- `ensureFreshSchedule`: let the request continue (don't await) when a resync is due.
- `groupQuery` in `src/lib/queries.ts`: `staleTime: 30_000`; mutations already call `invalidateQueries`.
- Home and My Tickets rows: `queryClient.prefetchQuery(groupQuery(groupId))` on pointer enter, focus and touch start.
- Check: compare timing logs before and after; typecheck.

## Optional ideas
- A lighter "single game" request for the panel instead of the full group record.
