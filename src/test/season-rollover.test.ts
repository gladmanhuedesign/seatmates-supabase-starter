import { describe, expect, it } from "vitest";
import { nextSeason, seasonEnding, seasonLabel } from "@/lib/season-rollover";

describe("season rollover", () => {
  it("moves to the next season", () => {
    expect(nextSeason("2026")).toBe("2027");
    expect(nextSeason("2026-2027")).toBe("2027-2028");
  });
  it("labels two-year seasons like 2027–28", () => {
    expect(seasonLabel("2027", true)).toBe("2027–28");
    expect(seasonLabel("2027-2028", true)).toBe("2027–28");
    expect(seasonLabel("2027", false)).toBe("2027");
  });
  it("shows the card within about three weeks of the last home game or after it", () => {
    const now = Date.parse("2027-04-01T00:00:00Z");
    expect(seasonEnding("2027-04-15T00:00:00Z", now)).toBe(true);
    expect(seasonEnding("2027-03-01T00:00:00Z", now)).toBe(true);
    expect(seasonEnding("2027-05-15T00:00:00Z", now)).toBe(false);
    expect(seasonEnding(null, now)).toBe(false);
  });
});
