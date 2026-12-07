import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guideHeadings, guidePlainText, parseGuide } from "@/content/guides";
import { firstGuideScreenshot, GUIDE_SCREENS } from "@/content/guides/screens";

const source = `---
slug: test
title: Test
description: Test
h1: Test
summary: Test
updated: 2026-12-06
answer: Fair shares: divide the cost first.
takeaways:
  - Include parking.
  - Track payments.
faq:
  - q: Who pays?
    a: Everyone.
---
## First step
**Plan** the cost. [check later]
[screen:NEW:ledger|mobile|Ledger]
[template-form]
[agreement-template]
[calculator]
## Run it with Rowbird
Use the app.
`;

describe("guide search content", () => {
  it("parses colon-containing direct answers and ordered takeaways without mixing FAQ values", () => {
    const guide = parseGuide(source);
    expect(guide.answer).toBe("Fair shares: divide the cost first.");
    expect(guide.takeaways).toEqual(["Include parking.", "Track payments."]);
    expect(guide.faq).toEqual([{ q: "Who pays?", a: "Everyone." }]);
  });
  it("plain text stays based on the supplied content date rather than today's date", () => {
    expect(guidePlainText(parseGuide(source))).toContain("Updated December 6, 2026");
  });
  it("plain text excludes editorial, screenshot and form directives", () => {
    const text = guidePlainText(parseGuide(source));
    expect(text).not.toMatch(/\[check|\[screen:|\[template-form\]|\[agreement-template\]|\[calculator\]/);
    expect(text).toContain("Plan the cost.");
  });
  it("uses stable heading anchors", () => {
    expect(guideHeadings(parseGuide(source))).toEqual([{ text: "First step", id: "first-step" }, { text: "Run it with Rowbird", id: "run-it-with-rowbird" }]);
  });
  it("skips pending screenshot paths and selects the first available image", () => {
    expect(firstGuideScreenshot("[screen:NEW:ledger|mobile|Ledger]")).toBeUndefined();
    const image = GUIDE_SCREENS["mobile-preferences"]?.image;
    expect(image).toBeTruthy();
    expect(firstGuideScreenshot("[screen:NEW:ledger|mobile|Ledger]\n[screen:mobile-preferences|mobile|Preferences]")).toBe(`https://rowbird.app${image}`);
  });
});

const robots = readFileSync("public/robots.txt", "utf8");
const crawlers = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "CCBot", "Bingbot"];
describe("crawler access", () => {
  for (const crawler of crawlers) {
    it(`${crawler} can read public guides but not app, admin or API pages`, () => {
      const block = robots.split(`User-agent: ${crawler}\n`)[1]?.split("User-agent:")[0] ?? "";
      expect(block).toContain("Allow: /\n");
      expect(block).toContain("Disallow: /g/\n");
      expect(block).toContain("Disallow: /admin\n");
      expect(block).toContain("Disallow: /api/\n");
      expect(block).not.toContain("Disallow: /guides");
    });
  }
});
