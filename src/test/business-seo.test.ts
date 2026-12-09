import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { Route as BusinessRoute } from "@/routes/business";
import { businessPlainText } from "@/content/business";
import { sitemapXML } from "@/lib/sitemap";
import { getGuide, guidePlainText, guides } from "@/content/guides";

type Meta = { name?: string; property?: string; content?: string };
describe("business SEO", () => {
  it("sets one business share image of each tag", () => {
    const head = (BusinessRoute.options.head as () => { meta: Meta[] })();
    const pick = (k: string) => head.meta.filter((m) => m.property === k || m.name === k);
    for (const k of ["og:image", "og:image:width", "og:image:height", "og:image:alt", "twitter:card", "twitter:image"]) expect(pick(k)).toHaveLength(1);
    expect(pick("og:image")[0]?.content).toBe("https://rowbird.app/og/rowbird-business.png");
    expect(pick("twitter:image")[0]?.content).toBe("https://rowbird.app/og/rowbird-business.png");
    expect(pick("twitter:card")[0]?.content).toBe("summary_large_image");
    expect(pick("og:image:alt")[0]?.content).toBe("Rowbird for Business: company season tickets, used by the right people");
    expect(existsSync("public/og/rowbird-business.png")).toBe(true);
  });
  it("includes the early-access section in the AI text", () => {
    const text = businessPlainText();
    expect(text).toContain("We're still building. Help shape what comes next.");
    expect(text).toContain("Tell us how you give out seats");
    expect(text).toContain("And much more to come.");
    expect(text).not.toContain("Fair Play rules");
    expect(text).toContain("not built yet");
  });
  it("adds both business guides to the guide list, sitemap source and llms.txt", () => {
    const llms = readFileSync("public/llms.txt", "utf8");
    for (const slug of ["how-to-manage-company-season-tickets", "company-season-ticket-policy-template"]) {
      expect(getGuide(slug)?.audience).toBe("business");
      expect(llms).toContain(`/guides/${slug}`);
    }
    const xml = sitemapXML("https://rowbird.app", guides.map((g) => ({ path: `/guides/${g.slug}`, lastmod: g.updated })));
    expect(xml).toContain("https://rowbird.app/guides/how-to-manage-company-season-tickets");
    expect(xml).toContain("https://rowbird.app/guides/company-season-ticket-policy-template");
    expect(llms).not.toContain("nine");
  });
  it("ships the policy downloads and keeps the marker out of plain text", () => {
    for (const ext of ["docx", "pdf", "txt"]) expect(existsSync(`public/downloads/rowbird-company-season-ticket-policy.${ext}`)).toBe(true);
    expect(guidePlainText(getGuide("company-season-ticket-policy-template")!)).not.toContain("[policy-template]");
  });
  it("resolves every internal guide link in the business guides", () => {
    for (const g of guides.filter((x) => x.audience === "business")) {
      for (const [, slug] of g.body.matchAll(/\]\(\/guides\/([a-z0-9-]+)\)/g)) expect(getGuide(slug!), slug).toBeDefined();
    }
  });
});
