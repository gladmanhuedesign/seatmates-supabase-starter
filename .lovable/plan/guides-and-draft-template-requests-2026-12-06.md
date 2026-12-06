# Guides and draft-template requests

## Pages and copy
- Copy the five supplied markdown files unchanged into `src/content/guides/`, and place the spreadsheet at `public/downloads/rowbird-season-ticket-draft-template.xlsx`.
- Add public, server-rendered `/guides` and `/guides/$slug` routes using the supplied front matter and body copy. Remove `[check…]` markers only while rendering; keep the source files intact.
- Render the final Rowbird section as a waitlist card, add FAQs, four related guides, cross-guide links, and the template form only at `[template-form]`. Unknown slugs use the existing not-found page.
- Match the charcoal, Bricolage Grotesque and scoreboard-green design with a roughly 720px article column. Add footer Guides navigation and a five-link “Guides for organizers” row on Home.

## Template requests and email
- Reuse the waitlist team picker for an optional team, with required email, an unticked updates checkbox and a hidden bot field.
- Store requests in a server-only `guide_template_requests` table. Enforce one request per normalized email per rolling 24 hours through a database function; this is an ad-hoc database-backed limit because the platform has no standard rate-limit primitive. Bot submissions get a generic success response without storing or sending.
- Add `source` to waitlist entries and save `guide:<slug>` from guide waitlist links; show it in Admin.
- Add the branded “Your season-ticket draft template” email with optional Google Sheets copy button and Excel download link. Add its Admin email preview. Always return usable download buttons even when sending fails.
- Put the empty `GUIDE_TEMPLATE_SHEET_URL` in one guide config constant. Show direct Sheets/Excel buttons beneath the form, omitting Sheets while its URL is empty.
- Add an admin-only Template requests list and CSV export.

## Search, privacy and verification
- Add per-guide canonical, Open Graph/Twitter metadata, branded guide share images, Article and FAQPage structured data. Include `/guides` and all five guide URLs in the sitemap with their supplied page-specific update dates; robots already allows them.
- Add only the two supplied privacy-policy passages.
- Add focused tests for marker stripping, guide lookup/cross-links, source attribution, daily request limiting and CSV escaping. Run the relevant tests and inspect the public pages, full server-rendered text, form behavior, metadata and downloads in the browser. Signed-in Admin verification may remain limited by the external Supabase test-session restriction.
