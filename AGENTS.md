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
- Design: always-dark "charcoal scoreboard" palette in `:root` (charcoal surfaces, scoreboard green primary, amber accent), Bricolage Grotesque + JetBrains Mono; member colors are `--member-0..7` tokens. Pages with a hero pass `hero` to AppShell so the image runs edge to edge behind the top bar. Why: user chose one dark look for everyone.
- Chat/trade tables deny browser access; `accept_trade` reserves seats and `confirm_trade` atomically moves them after receipt/payment confirmation. Why: private access and consistent multi-game exchanges.
- ChatPanel: fullScreen in inbox, panel when embedded. Why: one flow, two layouts.
- Stadium banners use Apple MapKit JS Look Around (user's choice over Google), loaded in the browser via `src/lib/mapkit-loader.ts`; tokens are ES256 JWTs signed server-side from `APPLE_MAPKIT_*` secrets. Stadium coordinates are found once by Apple search and cached on `teams.venue_lat/lng`; admins can override per group (`groups.view_lat/lng`). Why: no per-request key exposure, and one lookup per team.
- Group header photo comes from Wikimedia Commons (team article infobox venue → venue lead image, credited under the image); `HEADER_STYLE` in `src/components/group-hero.tsx` flips back to Apple Look Around, which is also the automatic fallback when no photo is found. Why: user wanted real stadium photos while keeping Look Around for rollback.
- Each club's two main colors live in `src/lib/team-colors.ts` (keyed `leagueId:code`) and are mirrored into `teams.primary_color` / `teams.secondary_color` when teams sync; screens read them with `colorsFromRow` and draw the team mark only through `src/components/team-badge.tsx`. Why: the native app and exports can read colors straight from the database, and one catalog keeps all 92 clubs consistent.
- AppShell caps width at `max-w-6xl`; `lead`/`aside` props give the desktop main+sticky-sidebar split; main links sit in the top bar from 700px. Why: desktop layout without losing mobile flow.
- Navigation is built around the current group (`useCurrentGroup` in `src/lib/current-group.ts`: URL param, `?group=`, or AppShell `groupId`, else localStorage then `profiles.last_group_id`). AppShell renders the group switcher and group-scoped nav; `GroupTabs` is only the Manage/More menu. Why: one nav for single- and multi-group users.
- `/home` and `/tickets` are redirect resolvers (first-run `/start`, last group, single group, else `/groups` = All groups via `HomeFeed`). Group Home and All groups share `src/components/home-feed.tsx`. Why: keep old links working without two homes.
- Offer seat text always comes from `seatLine()` in `src/lib/seat-line.ts` (package section/row/extras + the offer's own `seats`). Why: every surface shows exactly the seats offered.
- ChatRealtime listens on private per-user Broadcast channels with empty hints; server reads authorize content. History uses timestamp/id cursors. Why: privacy-safe live updates and complete history.
- Group resizing/rebalance uses `resize_group`, preserving holdings and ledger rows. Why: roster changes must not rewrite recorded exchanges.
- Sign-up only via personal links (`/auth?invite=`, `?approved=`), email locked; trigger `enforce_waitlist_signup` enforces it; site admins in `user_roles`. Why: UI checks are bypassable.
- Home hero: Wikimedia photos of 12 teams (`getHomeStadiumPhotos`, 24h cache). Why: no stored images.
- `game_favorites` seeded from "want" prefs by trigger when a draft opens. Why: both start paths; unstarring sticks.
- Sitemap from router `staticData.sitemap`; marketing heads via `marketingHead`; app pages noindex. Why: index marketing only.
- Circles: `circle_contacts` per member = inner circle; all of them = group-wide circle; details owner-only. Why: user choice.
- `getGroup`/`getHome` run independent reads, the daily schedule check and offer clock ticks in one parallel batch (status changes from a tick show on the next load); `groupQuery` stays fresh for 30s and game rows prefetch it on hover/touch. Why: game panels must open fast.
- Brand: `Logo` shows `public/brand/rowbird-logo.svg`; icons derive from `public/favicon.svg`. Why: one source.
