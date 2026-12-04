import { describe, expect, it } from "vitest";
import { paletteForEdit, teamColorEditSchema } from "@/lib/team-color-editor";

describe("admin team color edits", () => {
  it("saves both selected colors as a customized palette", () => {
    expect(paletteForEdit({ action: "save", leagueId: 57, code: "DET", primary: "#ab1234", secondary: "#56cd78" })).toEqual({ primary: "#AB1234", secondary: "#56CD78", customized: true });
  });
  it("restores the original pair and clears customization", () => {
    expect(paletteForEdit({ action: "restore", leagueId: 57, code: "DET" })).toEqual({ primary: "#CE2028", secondary: "#000000", customized: false });
  });
  it("rejects invalid colors rather than storing arbitrary CSS", () => {
    expect(teamColorEditSchema.safeParse({ action: "save", leagueId: 57, code: "DET", primary: "red", secondary: "#123456" }).success).toBe(false);
  });
  it("rejects clubs outside the known catalog", () => {
    expect(() => paletteForEdit({ action: "restore", leagueId: 57, code: "FAKE" })).toThrow("Unknown team");
  });
});