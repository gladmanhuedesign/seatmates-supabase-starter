import { describe, expect, it } from "vitest";
import { badgeInk, colorsFromRow, teamPillColors } from "@/lib/team-colors";
import { paletteForEdit, teamColorEditSchema } from "@/lib/team-color-editor";

describe("team-name pill overrides", () => {
  it("follows the team palette when no overrides are saved", () => {
    expect(teamPillColors({ primary: "#CE2028", secondary: "#000000" })).toEqual({ background: "#CE2028", border: "#000000", text: "var(--chalk)" });
  });
  it("uses dark text on a light default background", () => {
    expect(teamPillColors({ primary: "#FFFFFF", secondary: "#CE2028" }).text).toBe("var(--tile-scrim)");
  });
  it("overrides border independently while other values keep following the team", () => {
    expect(teamPillColors({ primary: "#CE2028", secondary: "#000000", pill: { border: "#FFFFFF" } })).toEqual({ background: "#CE2028", border: "#FFFFFF", text: "var(--chalk)" });
  });
  it("uses all three saved overrides without changing round badge colors", () => {
    const colors = { primary: "#CE2028", secondary: "#000000", pill: { border: "#ABCDEF", background: "#FFFFFF", text: "#123456" } };
    expect(teamPillColors(colors)).toEqual({ border: "#ABCDEF", background: "#FFFFFF", text: "#123456" });
    expect(badgeInk(colors)).toBe(badgeInk({ primary: "#CE2028", secondary: "#000000" }));
  });
  it("carries saved team-row overrides into every shared pill", () => {
    const colors = colorsFromRow({ league_id: 57, code: "DET", primary_color: "#CE2028", secondary_color: "#000000", pill_border_color: "#ABCDEF", pill_background_color: "#FFFFFF", pill_text_color: "#123456" });
    expect(colors?.pill).toEqual({ border: "#ABCDEF", background: "#FFFFFF", text: "#123456" });
  });
  it("saves normalized overrides and restores automatic pill colors", () => {
    const edit = paletteForEdit({ action: "save", leagueId: 57, code: "DET", primary: "#CE2028", secondary: "#000000", pillBorder: "#abcdef", pillBackground: null, pillText: "#123456" });
    expect(edit).toEqual({ primary: "#CE2028", secondary: "#000000", customized: true, pill: { border: "#ABCDEF", background: null, text: "#123456" } });
    expect(paletteForEdit({ action: "restore", leagueId: 57, code: "DET" })).toEqual({ primary: "#CE2028", secondary: "#000000", customized: false });
  });
  it("rejects invalid override colors before saving", () => {
    expect(teamColorEditSchema.safeParse({ action: "save", leagueId: 57, code: "DET", primary: "#CE2028", secondary: "#000000", pillText: "red" }).success).toBe(false);
  });
});