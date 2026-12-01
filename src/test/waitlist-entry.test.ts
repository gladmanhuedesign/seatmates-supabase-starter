import { describe, expect, it } from "vitest";
import { filterWaitlistTeams, shouldOfferOtherTeam, sortTeamsByCity, waitlistEntrySchema } from "@/lib/waitlist-entry";

const base = { first_name: "Dan", last_name: "Corcoran", email: "dan@example.com", group_size: 4 };
const KNOWN_TEAM = "00000000-0000-0000-0000-000000000000";

describe("waitlist entry rules", () => {
  it("accepts a team picked from the list", () => {
    expect(waitlistEntrySchema.safeParse({ ...base, team_id: KNOWN_TEAM }).success).toBe(true);
  });

  it("accepts a typed team name and league", () => {
    expect(waitlistEntrySchema.safeParse({ ...base, custom_team: "Chicago Dogs", custom_league: "MLB" }).success).toBe(true);
  });

  it("asks for the league when only a typed team name is given", () => {
    const r = waitlistEntrySchema.safeParse({ ...base, custom_team: "Chicago Dogs" });
    expect(r.success).toBe(false);
    if (r.success) throw new Error("expected the league to be required");
    expect(r.error.issues.find((i) => i.path[0] === "custom_league")?.message).toBe("Type your league");
  });

  it("asks for the team name when only a typed league is given", () => {
    const r = waitlistEntrySchema.safeParse({ ...base, custom_league: "MLS" });
    expect(r.success).toBe(false);
    if (r.success) throw new Error("expected the team name to be required");
    expect(r.error.issues.find((i) => i.path[0] === "custom_team")?.message).toBe("Type your team name");
  });

  it("rejects an entry with neither a picked team nor a typed team", () => {
    expect(waitlistEntrySchema.safeParse(base).success).toBe(false);
  });

  it("keeps one A–Z list ordered by city", () => {
    const sorted = sortTeamsByCity([
      { name: "Boston Bruins" },
      { name: "New York Yankees" },
      { name: "Arizona Diamondbacks" },
      { name: "Atlanta Hawks" },
      { name: "New York Islanders" },
    ]).map((t) => t.name);
    expect(sorted).toEqual([
      "Arizona Diamondbacks",
      "Atlanta Hawks",
      "Boston Bruins",
      "New York Islanders",
      "New York Yankees",
    ]);
  });

  it("filters locally by city, team name or league", () => {
    const teams = [
      { id: "1", name: "Detroit Pistons", league: "NBA" },
      { id: "2", name: "Detroit Red Wings", league: "NHL" },
      { id: "3", name: "Boston Bruins", league: "NHL" },
    ];
    expect(filterWaitlistTeams(teams, "detroit").map((team) => team.id)).toEqual(["1", "2"]);
    expect(filterWaitlistTeams(teams, "red wings").map((team) => team.id)).toEqual(["2"]);
    expect(filterWaitlistTeams(teams, "NHL").map((team) => team.id)).toEqual(["2", "3"]);
    expect(filterWaitlistTeams(teams, "Chicago Dogs")).toEqual([]);
  });

  it("offers Other for any typed search, even when teams match", () => {
    expect(shouldOfferOtherTeam("Chicago Dogs")).toBe(true);
    expect(shouldOfferOtherTeam("detroit")).toBe(true);
    expect(shouldOfferOtherTeam("   ")).toBe(false);
    expect(shouldOfferOtherTeam("")).toBe(false);
  });
});
