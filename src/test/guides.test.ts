import { describe, expect, it } from "vitest";
import { getGuide, guideContent, guides, guideUpdatedLabel, stripCheckMarkers } from "@/content/guides";
import { guideTemplateRequestSchema, guideRequestsCsv } from "@/lib/guide-requests";
import { waitlistEntrySchema } from "@/lib/waitlist-entry";

const waitlistBase = { first_name: "Dan", last_name: "Corcoran", email: "dan@example.com", group_size: 4, custom_team: "Detroit Tigers", custom_league: "MLB" };

describe("guide content", () => {
  it("loads every supplied guide, including the two business guides", () => {
    expect(guides.map((guide) => guide.slug)).toEqual([
      "how-to-run-a-season-ticket-draft",
      "fair-way-to-split-season-ticket-costs",
      "free-season-ticket-draft-template",
      "how-to-split-tigers-season-tickets",
      "what-to-do-with-season-tickets-you-cant-use",
      "how-to-split-red-wings-season-tickets",
      "season-ticket-sharing-agreement",
      "are-season-tickets-worth-it",
      "how-to-split-playoff-tickets",
      "how-to-manage-company-season-tickets",
      "company-season-ticket-policy-template",
    ]);
  });

  it("keeps editorial check markers in markdown but strips them from rendered content", () => {
    const guide = getGuide("how-to-split-tigers-season-tickets")!;
    expect(guide.body).toContain("[check the Tigers' promotions schedule]");
    expect(guide.faq.some((item) => item.a.includes("[check]"))).toBe(true);
    const content = guideContent(guide);
    expect(`${content.main} ${content.pitchBody}`).not.toMatch(/\[check/i);
    expect(stripCheckMarkers(guide.faq.map((item) => item.a).join(" "))).not.toMatch(/\[check/i);
  });

  it("leaves the template marker only in the template guide and keeps the final Rowbird pitch separate", () => {
    expect(guideContent(getGuide("free-season-ticket-draft-template")!).main).toContain("[template-form]");
    expect(guideContent(getGuide("how-to-run-a-season-ticket-draft")!).main).not.toContain("[template-form]");
    expect(guideContent(getGuide("how-to-run-a-season-ticket-draft")!).pitchHeading).toBe("Run your draft in Rowbird");
  });

  it("links related topics without changing the visible supplied phrase", () => {
    const draft = guideContent(getGuide("how-to-run-a-season-ticket-draft")!).main;
    expect(draft).toContain("[one shared list](/guides/free-season-ticket-draft-template)");
    expect(draft).toContain("[season cost](/guides/fair-way-to-split-season-ticket-costs)");
    expect(draft).toContain("[No plan for unused games](/guides/what-to-do-with-season-tickets-you-cant-use)");
  });

  it("uses the supplied page-specific update date and returns no unknown guide", () => {
    expect(guideUpdatedLabel("2026-12-06")).toBe("Updated December 6, 2026");
    expect(getGuide("not-a-guide")).toBeUndefined();
  });
});

describe("template requests and attribution", () => {
  it("allows an optional team but requires a valid email", () => {
    expect(guideTemplateRequestSchema.safeParse({ email: "person@example.com", wants_updates: false, source: "guide:free-season-ticket-draft-template" }).success).toBe(true);
    expect(guideTemplateRequestSchema.safeParse({ email: "not-an-email", wants_updates: false, source: "guide:free-season-ticket-draft-template" }).success).toBe(false);
  });

  it("records only a valid guide source on a waitlist entry", () => {
    expect(waitlistEntrySchema.safeParse({ ...waitlistBase, source: "guide:how-to-run-a-season-ticket-draft" }).success).toBe(true);
    expect(waitlistEntrySchema.safeParse({ ...waitlistBase, source: "https://example.com" }).success).toBe(false);
  });

  it("escapes commas, quotes and newlines in the Admin CSV", () => {
    const csv = guideRequestsCsv([{ id: "1", email: "person@example.com", team: 'Detroit, "Tigers"\nMain', wantsUpdates: true, source: "guide:free-season-ticket-draft-template", createdAt: "2026-12-06T00:00:00Z" }]);
    expect(csv).toContain('"Detroit, ""Tigers""\nMain"');
    expect(csv).toContain("person@example.com");
    expect(csv).toContain(",Yes,guide:free-season-ticket-draft-template,");
  });
});
