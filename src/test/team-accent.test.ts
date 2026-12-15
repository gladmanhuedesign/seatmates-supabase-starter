import { describe, expect, it } from "vitest";
import { ACCENT_WHITE, contrastRatio, teamAccent, TEAM_COLORS } from "@/lib/team-colors";

const CARD = "#232323";
const AMBER_HUE = 38;

function hue(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
const near = (a: number, b: number, by: number) => Math.abs(((a - b + 540) % 360) - 180) <= by;

describe("team accent", () => {
  it.each([
    ["Red Wings", "#CE2028", "#000000", "#CE2028"],
    ["Maple Leafs", "#00205B", "#00549C", "#00205B"],
    ["Lakers", "#552583", "#FDB927", "#552583"],
  ])("%s get their team colour, lightened to read on a card", (_team, primary, secondary, source) => {
    const accent = teamAccent({ primary, secondary });
    expect(accent).not.toBe(ACCENT_WHITE);
    expect(near(hue(accent), hue(source), 3)).toBe(true);
    expect(contrastRatio(accent, CARD)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(accent, CARD)).toBeGreaterThanOrEqual(contrastRatio(source, CARD));
  });

  it.each([
    ["Bruins", "#000000", "#FFB81C"],
    ["Flyers", "#F74902", "#000000"],
    ["Kings", "#000000", "#A2AAAD"],
  ])("%s fall back to white (black, grey or too close to amber)", (_team, primary, secondary) => {
    expect(teamAccent({ primary, secondary })).toBe("#F4F4F1");
  });

  it("is white when there is no team", () => {
    expect(teamAccent(null)).toBe("#F4F4F1");
  });

  it("never lands near the amber attention colour and always reads on a card, for every team", () => {
    for (const [key, colors] of Object.entries(TEAM_COLORS)) {
      const accent = teamAccent(colors);
      expect(contrastRatio(accent, CARD), key).toBeGreaterThanOrEqual(4.5);
      if (accent !== ACCENT_WHITE) expect(near(hue(accent), AMBER_HUE, 27), key).toBe(false);
    }
  });
});
