# Roadmap

## Open
- [ ] Click through the new group wizard while signed in (can't be checked from here: this project's Supabase is user-managed, so no test session can be minted)
- [ ] Add Telnyx keys (waiting on user)
- [ ] Enable Email provider in Supabase; set Site URL to https://rowbird.app (after the domain is connected) and add https://rowbird.app/** plus the preview URL under Redirect URLs (waiting on user)
- [ ] Turn on phone sign-in and the Send SMS hook in the Supabase dashboard (waiting on user)

## Done this round
- [x] Add group size (including creator), named email invitations, share links/email drafts and equal shares on joining; wait for the planned roster before auto/random/draft
- [x] Group setup: full season vs subset (tick games off the home list, with all/weekends/weekdays filters)
- [x] Group setup: choose how games get handed out — by hand, auto fair split, live draft, or random; every method hands out whole games, seats split by hand afterwards
- [x] Auto assign: fair balanced split by share, balancing weekends, big opponents and months
- [x] Random: dealt at random, but in proportion to each member's share
- [x] Live draft: everyone picks together in one sitting, snake order with bigger shares picking more often
- [x] Plan editor in Setup: change the plan's games and the handout method later

## Later (not in v1)
- Auto-draft, trades; chat; push notifications; Help me sell; calendar & CSV export
