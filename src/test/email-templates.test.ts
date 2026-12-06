import { describe, expect, it } from "vitest";
import { guideTemplateEmail, offerToContactEmail, renderEmail } from "@/lib/email-templates.server";

describe("email templates", () => {
  const body = offerToContactEmail({
    holder: "<b>Mike</b>",
    firstName: "Jen & Co",
    game: { team: "Detroit Red Wings", opponent: "Leafs", startsAt: null },
    seatLine: "Sec 112 · Row 8 · Seats 3, 4",
    priceCents: 0,
    note: '"><script>x</script>',
    claimPath: "/claim/abc",
  });
  const email = renderEmail(body, { origin: "https://rowbird.app" });

  it("escapes user-supplied text", () => {
    expect(email.html).not.toContain("<b>Mike</b>");
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;b&gt;Mike&lt;/b&gt;");
  });
  it("uses absolute links and includes a plain-text version", () => {
    expect(email.html).toContain('href="https://rowbird.app/claim/abc"');
    expect(email.text).toContain("See the offer: https://rowbird.app/claim/abc");
    expect(email.text).toContain("Price: Free");
  });
  it("names the holder in the subject", () => {
    expect(email.subject).toBe("<b>Mike</b> offered you a Detroit Red Wings game");
  });

  it("renders the guide template email with Sheets and Excel links", () => {
    const content = renderEmail(guideTemplateEmail({ sheetUrl: "https://docs.google.com/spreadsheets/d/abc/copy", downloadPath: "/downloads/rowbird-season-ticket-draft-template.xlsx" }));
    expect(content.subject).toBe("Your season-ticket draft template");
    expect(content.html).toContain("Make a copy in Google Sheets");
    expect(content.html).toContain('href="https://docs.google.com/spreadsheets/d/abc/copy"');
    expect(content.html).toContain('href="https://rowbird.app/downloads/rowbird-season-ticket-draft-template.xlsx"');
    expect(content.text).toContain("Or download it for Excel: https://rowbird.app/downloads/rowbird-season-ticket-draft-template.xlsx");
  });

  it("omits the Sheets button until its URL is configured", () => {
    const content = renderEmail(guideTemplateEmail({ downloadPath: "/downloads/rowbird-season-ticket-draft-template.xlsx" }));
    expect(content.html).not.toContain("Make a copy in Google Sheets");
    expect(content.html).toContain("Or download it for Excel");
  });
});
