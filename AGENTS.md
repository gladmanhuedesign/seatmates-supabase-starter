<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Rowbird architecture rules
- Guide calculator math is pure in `season-ticket-calculator.ts`; UI state stays local and agreement text comes from the supplied document. Why: testable costs and no collection of visitor inputs.
- Admin emulation keeps the real bearer session and validates its platform role on every call; verified admins act fully as the target (real changes allowed, server-logged) except account deletion and browser-session uploads. Identity changes reload to discard caches; private realtime stays on polling. Why: user chose full interactive testing as other members.
- Standalone pages use non-nested route names (e.g. groups_.new). Why: directory pages do not render child outlets.
- Home group tiles reuse the stadium-photo query/cache and keep Commons attribution outside the group link. Why: reuse venue photos without nested links.
- Scan lazy routes and shared controls during Vite dependency optimization; explicitly include controls implicated in reloads. Why: discovering dependencies during navigation reloads the preview and aborts in-flight server calls.
- Save planned split size on groups and pending email invitees separately; invitations grant no access until the recipient joins, and only group admins can read invitee emails. Why: reserve the roster without creating accounts or exposing contact details.
- Web-only app (mobile-first). Native app is built separately by the user; don't add native tooling here.
- Database access goes through server functions (`src/lib/*.functions.ts`) using the admin client after explicit membership/role checks in `src/lib/access.server.ts`. Group tables have RLS on with no client policies on purpose; only `profiles` (own row) and `teams`/`team_games` (signed-in read) are client-readable. Why: per-group privacy rules (handles, emails, phones) are easier to enforce in one place.
- Group roles live in `group_roles` (one row per role per group), never on profiles. Why: one person can hold several roles per group.
- Nothing is assigned when a group is created. Members mark each planned game "can't go", "really want" or leave it neutral; every group member can see the answers (game card and trade screen; user's choice); an admin starts assignment (which locks them) once everyone with a share has submitted or the answer deadline passes. Auto and random respect availability first, then share counts, then wanted games; a game nobody can go to still goes to whoever is furthest below their share. Why: nobody should be handed a game they can't attend, and the admin must stay in control of when the split happens.
- Schedules come from free league feeds: MLB Stats API, NHL web API, ESPN for NBA (cdn.nba.com blocks server requests). League ids 1/12/57 in rules.ts; `currentSeason` there too. Groups only use the current/upcoming season, derived server-side from the team. Why: the data source only covers current seasons.
- Schedules and resync when a group page loads and the last sync is over 24h old, or on the admin Resync button. Moved games keep holders and set `moved_at`.
- Sign-in codes: Supabase Send SMS hook → `/api/public/sms-hook` (Standard Webhooks signature) → Telnyx. Offer/award texts use the same Telnyx sender and never block the flow on failure.
- Design: always-dark "charcoal scoreboard" palette in `:root` (charcoal surfaces, white primary, amber accent, green success), Bricolage Grotesque + JetBrains Mono; member colors are `--member-0..7` tokens. Pages with a hero pass `hero` to AppShell so the image runs edge to edge behind the top bar. Why: user chose one dark look for everyone.
- Chat/trade tables deny browser access; `accept_trade` reserves seats and `confirm_trade` atomically moves them after receipt/payment confirmation. Why: private access and consistent multi-game exchanges.
- ChatPanel: fullScreen in inbox, panel when embedded. Why: one flow, two layouts.
- Look Around banners: MapKit JS via `src/lib/mapkit-loader.ts`, server-signed tokens from `APPLE_MAPKIT_*`; coords cached on `teams.venue_lat/lng`, per-group override `groups.view_lat/lng`. Why: no key exposure, one lookup per team.
- Group header: team + venue/seats only (group name only in switcher); Commons photo, `HEADER_STYLE` flips to Look Around. Why: one job per place; rollback.
- Team colors default to `src/lib/team-colors.ts`; site-admin edits live in `team_color_settings` keyed by league/code. Database triggers atomically mirror edits to every season's `teams` rows and preserve customized palettes on sync/new seasons; screens use `colorsFromRow` and `TeamBadge`. Why: web/native share persistent palettes without feed resets.
- AppShell caps width at `max-w-6xl`; `lead`/`aside` props give the desktop main+sticky-sidebar split; main links sit in the top bar from 700px. Why: desktop layout without losing mobile flow.
- Nav centers on the current group (`useCurrentGroup`: URL/`?group=`/AppShell `groupId`, then localStorage, then `profiles.last_group_id`); `GroupTabs` is only Manage/More; `/home`, `/tickets` are redirect resolvers; `/groups` = All groups (`HomeFeed`, shared with group Home). Why: one nav for single and multi-group users.
- Offer seat text only via `seatLine()` (`src/lib/seat-line.ts`). Why: exact seats everywhere.
- ChatRealtime listens on private per-user Broadcast channels with empty hints; server reads authorize content. History uses timestamp/id cursors. Why: privacy-safe live updates and complete history.
- Group resizing/rebalance uses `resize_group`, preserving holdings and ledger rows. Why: roster changes must not rewrite recorded exchanges.
- Sign-up only via personal links (`/auth?invite=`, `?approved=`), email locked; trigger `enforce_waitlist_signup` enforces it; site admins in `user_roles`. Why: UI checks are bypassable.
- Photo storage/suggestions: see src/lib/AGENTS.md. Why: reliable photos, admin control.
- `game_favorites` seeded from "want" prefs by trigger when a draft opens. Why: both start paths; unstarring sticks.
- Sitemap from router `staticData.sitemap`; marketing heads via `marketingHead`; app pages noindex. Why: index marketing only.
- Guide copy, author and screenshot registry live in `src/content/guides`; SSR and `/llms-full.txt` share its parser. Template requests use a server-only daily-limit RPC; downloads stay independent of email. Why: synchronized public content and reliable lead capture.
- Circles: `circle_contacts` per member = inner circle; all of them = group-wide circle; details owner-only. Why: user choice.
- `getGroup`/`getHome` run independent reads, the daily schedule check and offer clock ticks in one parallel batch (status changes from a tick show on the next load); `groupQuery` stays fresh for 30s and game rows prefetch it on hover/touch. Why: game panels must open fast.
- Brand (white/charcoal logo files, `--success`, team accent rule and uses): see src/lib/AGENTS.md. Why: one source.
- Interior screening: see src/lib/AGENTS.md. Why: portable decoding.
- Email: Lovable managed app emails, sender domain updates.rowbird.app, From notifications@rowbird.app, Reply-To privacy@rowbird.app, all via sendEmail() in src/lib/email.server.ts (never throws, skips without LOVABLE_API_KEY). Why: managed delivery/unsubscribe.
- Email content: build every email with templates in src/lib/email-templates.server.ts (renderEmail → {subject, html, text}, escaped, absolute links); notify() accepts an optional template body, else generic. Previews at /admin/emails. Why: one branded, client-safe layout.
- Moving a held game: one "Offer or trade" sheet (offer / open to trades / swap). A game is in one state at a time; `src/lib/game-status.ts` defines it and `game-actions.server.ts` (`assertGameFree`, `clearGameState`) enforces it in createOffer, createTradePost and new proposals (counters exempt). Board posts are member-only (`visibleBoardPosts`); SQL `send_trade_post_nudges` (hourly) sends the one 4-day reminder. Why: the rule must hold on every path, not just in the sheet.

- Demo groups use guarded access and delivery in `demo.server.ts` plus database triggers; see `src/lib/AGENTS.md`. Why: private screenshot fixtures must stay silent even when cron or emulation acts.
- Circle Friends: see src/lib/AGENTS.md. Why: friend access must never create group membership.
