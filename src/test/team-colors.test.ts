import { describe, expect, it } from "vitest";
import { badgeInk, colorsFor, colorsFromRow, sportForLeague, TEAM_COLORS } from "@/lib/team-colors";

const hex = /^#[0-9a-f]{6}$/i;

describe("team colors", () => {
  it("covers every team Rowbird has: 30 MLB, 30 NBA, 32 NHL", () => {
    const byLeague = (id: number) => Object.keys(TEAM_COLORS).filter((k) => k.startsWith(`${id}:`)).length;
    expect(byLeague(1)).toBe(30);
    expect(byLeague(12)).toBe(30);
    expect(byLeague(57)).toBe(32);
    expect(Object.keys(TEAM_COLORS)).toHaveLength(92);
  });

  it("gives each team two different, readable hex colors", () => {
    for (const [key, c] of Object.entries(TEAM_COLORS)) {
      expect(hex.test(c.primary), key).toBe(true);
      expect(hex.test(c.secondary), key).toBe(true);
      expect(c.primary === c.secondary, key).toBe(false);
    }
  });

  it("keeps the Red Wings red and black, as asked", () => {
    expect(colorsFor(57, "DET")).toEqual({ primary: "#CE2028", secondary: "#000000" });
  });

  it("picks the sport from the league", () => {
    expect(sportForLeague(1)).toBe("baseball");
    expect(sportForLeague(12)).toBe("basketball");
    expect(sportForLeague(57)).toBe("hockey");
    expect(sportForLeague(99)).toBeNull();
    expect(sportForLeague(null)).toBeNull();
  });

  it("draws the badge icon in ink that shows on both halves", () => {
    expect(badgeInk({ primary: "#CE2028", secondary: "#000000" })).toBe("#FFFFFF");
    expect(badgeInk({ primary: "#EFEBCE", secondary: "#FDB827" })).toBe("#0B0B0B");
  });

  it("uses the colors stored on the team, then the catalog, then nothing", () => {
    const row = { code: "DET", league_id: 57, primary_color: "#111111", secondary_color: "#222222" };
    expect(colorsFromRow(row)).toEqual({ primary: "#111111", secondary: "#222222" });
    expect(colorsFromRow({ ...row, primary_color: null })).toEqual({ primary: "#CE2028", secondary: "#000000" });
    expect(colorsFromRow({ code: "ZZZ", league_id: 57, primary_color: null, secondary_color: null })).toBeNull();
    expect(colorsFromRow(null)).toBeNull();
  });
});
