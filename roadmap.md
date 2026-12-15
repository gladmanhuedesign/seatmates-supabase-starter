# Roadmap

## Four additional public guides
- [x] Register the four unchanged guides, existing screenshots, cross-links and search listings
- [x] Agreement Word/PDF downloads and plain-text clipboard card, without email
- [x] Client-only cost calculator with example values, validation and 30 unit tests
- [x] Public SSR, metadata/schema, screenshots, downloads, clipboard, calculator, mobile fit and all 350 tests verified

## Guides author and Tigers demo follow-up
- [x] Supplied author photo/bio and exact shorter descriptions
- [x] Demo privacy, delivery/SQL notification suppression, Admin label and populated 81-game Tigers group
- [x] Desktop/mobile author/SEO verified; exact shares and seeded states read back, database suppression/guard checks passed; all 320 tests passed
- [ ] Signed-in Corktown Nine and Admin Demo groups walkthrough — external Supabase cannot mint a test session

## Guides screenshot and search pass
- [x] Supplied copy preserved except approved description changes, quick answers/takeaways, four WebP screenshots, author and contents; 11 requested screenshot slots await uploads
- [x] Article/FAQ/breadcrumbs and homepage Organization/WebSite, crawler exclusions, llms.txt and markdown-derived llms-full.txt
- [x] Private notification-free Corktown Nine demo — $8,400 cost, six $1,400 shares, 81 drafted home games, one offer/post/swap and sample ledger/chat
- [x] Desktop/mobile SSR, screenshots, table scrolling, responsive contents, schema, sitemap dates and exact source verified; 320 tests passed; all descriptions now within 160 characters

## Guides and template requests
- [x] Five supplied guides copied unchanged; public index/detail routes, rendered-note stripping, FAQs, cross-links and Rowbird waitlist cards
- [x] Template spreadsheet download, optional Google Sheets config, branded email and preview
- [x] Private template-request storage with daily per-email limit, bot honeypot, Admin list/CSV and guide-source waitlist attribution
- [x] Verify SSR content/metadata, sitemap, downloads and public form end to end; one request saved, repeat blocked, test row removed; desktop/mobile checked
- [ ] Signed-in Admin request-list and email-preview walkthrough — requires an external Supabase test session

## Admin user emulation
- [x] Platform-admin user picker, effective-identity reads, persistent banner and one-click exit
- [x] Verify authorization and read-only boundaries (269 regression tests passed); desktop/phone banner and exit checked
- [ ] Signed-in user-switching walkthrough — requires a test session from the external Supabase project

## Legal pages
- [x] Add supplied Privacy Policy and Terms unchanged, plus approved website analytics/hosting disclosure
- [x] Public server-rendered legal pages, sitemap/metadata/anchors, and requested footer/account/claim/join/help links
- [x] Verify public pages, full text, and navigation on desktop/mobile; routing tests pass
- [ ] Signed-in profile/menu/Help/Settings legal-link click-through — user-managed Supabase cannot mint a test session

## Preference completion
- [x] Home preference action, dismissal after submission, admin completion progress, and explicit Neutral in game menus
- [ ] Signed-in preference submission and editing through Games — blocked because user-managed Supabase cannot mint a test session

## Open
- [ ] Approval emails to waitlist people — sends once the rowbird.app email domain is set up (until then they learn on their next sign-up try)
- [ ] Automatic invitation emails and admin resend controls — blocked until the sender domain is configured
- [ ] Signed-in verification of the full-page offer flow, Home draft cards, profile hub, avatar upload, settings (password change, notification switches, delete account), resizing, scheduled drafts, trade exchange, older chat/live messages, and doubleheaders — this user-managed Supabase cannot provide a test session
- [ ] Click through the unified chat, trades and the group wizard while signed in (can't be checked from here: this project's Supabase is user-managed, so no test session can be minted)
- [ ] Add Telnyx keys (waiting on user)
- [ ] Enable Email provider in Supabase; set Site URL to https://rowbird.app (after the domain is connected) and add https://rowbird.app/** plus the preview URL under Redirect URLs (waiting on user)
- [ ] Turn on phone sign-in and the Send SMS hook in the Supabase dashboard (waiting on user)

## In progress
- [x] Circles: one inner circle of contacts per member (first/last name + email and/or phone), group-wide circle from everyone's contacts, no outer circle; details owner-only
- [x] Offer claim links for contacts without accounts (claim/pass page, nudge to join, holder notified)
- [ ] Actually delivering claim links by email/text — waits on the email domain and Telnyx keys

## New this ask
- [x] Combine team colors/photos in Admin with live exterior overlays and app-wide team-name pill overrides (default to team palette; round badges unchanged); 35 tests pass, desktop/phone isolated previews checked
- [ ] Signed-in combined Teams save/read-back — blocked by unavailable test sessions on user-managed Supabase
- [x] Photo replacements require admin approval, including monthly suggestions; initial import may fill missing photos

- [x] Store stadium photos and credits; monthly checks suggest replacements for admin approval; Admin photo previews and updates; 168 photos imported, 16 unavailable views flagged; 199 tests pass; desktop/mobile public images verified
- [ ] Activate monthly external scheduler — user must save STADIUM_PHOTO_REFRESH_SECRET in GitHub Actions and publish the new photo endpoint
- [ ] Signed-in photo approval/upload check — this user-managed Supabase cannot mint a test session

- [x] Arena interiors: multi-query ranking, bounded pixel screening, old interior fallback, refreshed interior cache, and regression tests; live Seattle lookup and selected photo inspected (signed-in panel unavailable)
- [x] Fix Admin color authorization and separate Waitlist/Team colors with independent loading and retry states; signed-in checks unavailable on user-managed Supabase
- [x] Admin team-color editor: all 92 teams, two editable colors, live badge/game tile, Save/Restore; persistence/permissions SQL tests and 169 tests pass; desktop/phone isolated previews checked
- [ ] Signed-in Admin color-save click-through — blocked because this user-managed Supabase cannot mint a test session
- [x] Photo credit on the right side everywhere a stadium photo is used: group header, game panel, home group tiles, rotating home hero
- [x] Game panel: per-member "Trade to" / "Offer it to" on own games, "Request trade" beside the holder otherwise
- [x] Cache stadium metadata across reloads and images for tile/header reuse; 14 tests pass and browser confirms repeat image use without a download (signed-in tile/header checks still blocked by test-session availability)
- [x] Allow preference updates on assigned games from the group Home list and calendar details; hide and redirect the full Game preferences page
- [x] Show the selected member's preferences and can't-go answers beside every selectable game in the trade builder
- [x] Waitlist team picker: one A–Z list ordered by city with the league beside each name, plus "Other team" that asks for a typed team name and league
- [x] Keep Home's stadium-light vignette; remove the added team-color group-page gradients while preserving stadium headers and charcoal backgrounds
- [x] Full-page Can't go offer flow with searchable inner-circle/group-member subsets, all-or-nothing group members' inner circles, private recipient lists, and individual/whole-audience expansion without re-notifying existing recipients
- [x] Verified 118 tests, TypeScript, clean preview build, and existing opened-tier data compatibility; signed-in visual testing remains unavailable with this user-managed Supabase
- [x] Live draft order strip: upcoming picks with round markers, a "You're on the clock in X picks" line, and a per-pick countdown that picks a wanted game for anyone whose time runs out
- [x] Collapsible By weekday / My favorites / My picks panels in the draft room, remembered per group on this device

## Navigation restructure (this ask)
- [x] Current group + switcher, group-scoped nav (members/friends), avatar menu, first-run screen, All groups, /home and /tickets redirects
- [x] Games page with Mine filter; friends' Offers tab; group-scoped chat (DMs in every shared group)
- [x] Set up next season card and copy
- [x] Exact seat line on offers everywhere (offer page, claim page, lists, game panel, chat header, notifications/texts, handoff)
- [ ] Signed-in click-through of the new nav — can't be checked from here (no test session on this user-managed Supabase)

## Done this round
- [x] Home: one card per live draft and per draft starting within six hours, with a ticking countdown and Enter/Open button; live drafts sort first
- [x] Draft scheduling: members are alerted on the first schedule and every changed time; unchanged saves and clearing stay quiet
- [x] Verified 111 tests, TypeScript, clean diff and preview build; scheduling rules cover the exact six-hour cutoff and alert changes
- [x] Remove draft auto-pick alerts and add once-per-member in-app reminders one hour and five minutes before start; reuse the existing minute-level draft check
- [x] Eight Seattle Kraken sample groups: ready and completed examples for by hand, fair split, random, and live draft
- [x] Profile hub on phone (bottom-bar Profile opens a page of six choices) and a Profile dropdown in the top bar: Profile, Settings, Payment handles, Help, Admin · Waitlist (admins only), Sign out
- [x] Avatar upload: pick a photo, it is cropped to a square and stored in the private `avatars` bucket; shows in chat messages, group member lists, member filter chips, game holder pills, seat rows and the group's member stack, with initials on the member colour as fallback
- [x] Settings page: change password (current password checked first), ticket transfer email, three email switches (offers/handoffs, trades, group news) that also gate the emails actually sent, and delete account with typed-email confirmation
- [x] Payment handles page; Help page with in-app FAQ and contact email dan@gladmanhue.com
- [x] Account deletion now works for people who accepted a group invite or had seats held in a trade, and refuses while they are the only owner of a group
- [x] Public marketing site (Home, How it works, FAQ, Waitlist), waitlist-only sign-up (invitees skip it, existing accounts kept), admin waitlist page for approving people
- [x] Editable planned group size with optional equal shares/dues rebalance, preserving payments and game assignments
- [x] Automatic scheduled drafts with prerequisite checks; one SQL job checks each minute
- [x] Accepted trades reserve seats; both ticket confirmations and any cash confirmations atomically complete ownership moves
- [x] Older chat loading plus private per-user live refresh signals; slower polling remains as a disconnect fallback
- [x] Group calendar doubleheaders open a same-day picker with both games
- [x] Homepage group tiles with stadium-photo backgrounds, team badges, photo credits and mobile/desktop grid layout
- [x] Group header hierarchy: group name above a bigger team name, back arrow in a circle, sport-icon badge in the team's two colors; badge also on Groups list and Home group cards; colors for all 92 saved teams stored on `teams`
- [x] Remove Chat from group tabs; open inbox conversations full-screen with a back button, no bottom navigation and a pinned message box; inbox unchanged (7 relevant tests pass; signed-in visual check unavailable)
- [x] Main navigation: Home, Groups, Chat, My tickets, Profile; Groups directory and unified Chat inbox with group chats, group-scoped one-to-one/custom multi-person conversations, and offer/handoff threads
- [x] Group chat, offer threads and private buyer–seller messages; automatic handoff updates; report/admin review, direct-message block and thread mute
- [x] Private trade proposals with any games/cash terms, accept/decline/counter, atomic seat moves, accepted-trade chat updates and an open group trade board
- [x] Preferences step before assignment: every member marks each planned game "can't go", "really want" or neutral; only they and the admins see it; an admin sets an answer deadline and starts assignment, which locks answers; auto and random respect availability first, then shares, then wanted games; a game nobody can go to still goes to whoever is furthest below their share; manual and draft warn but allow overrides
- [x] Add group size (including creator), named email invitations, share links/email drafts and equal shares on joining; wait for the planned roster before auto/random/draft
- [x] Group setup: full season vs subset (tick games off the home list, with all/weekends/weekdays filters)
- [x] Group setup: choose how games get handed out — by hand, auto fair split, live draft, or random; every method hands out whole games, seats split by hand afterwards
- [x] Auto assign: fair balanced split by share, balancing weekends, big opponents and months
- [x] Random: dealt at random, but in proportion to each member's share
- [x] Live draft: everyone picks together in one sitting, snake order with bigger shares picking more often
- [x] Plan editor in Setup: change the plan's games and the handout method later

## Later (not in v1)
- Auto-draft; push notifications; Help me sell; calendar & CSV export

- [x] Stadium Look Around banner on group page (Apple MapKit JS; needs Apple Team ID, Key ID, private key)

- Notifications: in-app bell + chat badge (in progress); email copies of each notification (waits on the rowbird.app email domain setup)
- [x] Generate 480/960/1600px photo sizes and responsive delivery; all 168 existing photos resized into 504 files; public desktop/mobile delivery verified
- [x] Admin Commons image search with credited previews, exterior/interior selection and confirmation; 56 photo tests pass; signed-in Admin verification still unavailable
- [x] Sport-default interiors (basketball/hockey/baseball) with no visible credit; nine CDN size variants; interior-only Admin removal and monthly suggestions preserve defaults; 66 tests pass; desktop/mobile asset delivery verified
- [ ] Signed-in interior Remove and game-panel read-back — user-managed Supabase cannot mint a test session

## Rowbird for Business
- [x] Public early-access page, existing-product screenshots, FAQ, SEO and AI listings
- [x] Private business leads, validated form, published-only confirmation and Admin CSV
- [x] Desktop/phone and real preview submission checked; test lead removed; validation/insert tests pass
- [ ] Signed-in Admin walkthrough and real email delivery — external Supabase test session unavailable; preview intentionally sends nothing
- [ ] Server-enforced submission limit — needs approval for a custom workaround; browser cooldown included

## Circle Friends Phase 3
- [x] Atomic friend awards/payment steps, private handoffs, and native RPC contract
- [x] Private friend threads, holder inbox, web payment/award controls and holder-only history
- [x] Event-delivery endpoint and SQL expiration/reminder reconciliation
- [ ] Activate native/unattended delivery: publish and connect the two Supabase Database Webhooks (shared secret saved); Telnyx keys remain missing
- [x] 422 regression tests and rollback-only SQL award/privacy checks; build passed; real public claim page and protected-page redirects checked
- [ ] Signed-in holder/friend walkthrough and real email/SMS delivery — unavailable test session; webhooks/Telnyx activation required
