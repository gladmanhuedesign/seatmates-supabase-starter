import { describe, expect, it } from "vitest";

import { filterDraftGames, opponentMatches, shareTotal } from "@/lib/draft-view";

const GAMES = [
  { id: "a", startsAt: "2027-04-06T23:00:00Z", opponent: "Boston Red Sox" }, // Tue
  { id: "b", startsAt: "2027-04-07T18:05:00Z", opponent: "Toronto Blue Jays" }, // Wed
  { id: "c", startsAt: "2027-05-05T23:00:00Z", opponent: "Red Sox" }, // Wed, May
];

const ALL = { days: [] as number[], months: [] as string[], query: "" };

describe("draft room filters", () => {
  it("finds games by team name, ignoring case, spaces and punctuation", () => {
    expect(filterDraftGames(GAMES, { ...ALL, query: "red sox" }).map((g) => g.id)).toEqual(["a", "c"]);
    expect(filterDraftGames(GAMES, { ...ALL, query: "RED SOX" }).map((g) => g.id)).toEqual(["a", "c"]);
    expect(filterDraftGames(GAMES, { ...ALL, query: "redsox" }).map((g) => g.id)).toEqual(["a", "c"]);
    expect(filterDraftGames(GAMES, { ...ALL, query: "jays" }).map((g) => g.id)).toEqual(["b"]);
    expect(filterDraftGames(GAMES, { ...ALL, query: "royals" })).toEqual([]);
  });

  it("combines the team search with the weekday and month filters", () => {
    expect(filterDraftGames(GAMES, { ...ALL, query: "sox", days: [2] }).map((g) => g.id)).toEqual(["a"]);
    expect(filterDraftGames(GAMES, { ...ALL, query: "sox", months: ["May"] }).map((g) => g.id)).toEqual(["c"]);
    expect(filterDraftGames(GAMES, { ...ALL, days: [3] }).map((g) => g.id)).toEqual(["b", "c"]);
  });

  it("allows several weekdays and months at once", () => {
    expect(filterDraftGames(GAMES, { ...ALL, days: [2, 3] }).map((g) => g.id)).toEqual(["a", "b", "c"]);
    expect(filterDraftGames(GAMES, { ...ALL, days: [2, 3], months: ["Apr"] }).map((g) => g.id)).toEqual(["a", "b"]);
  });

  it("shows only favorites when that toggle is on", () => {
    expect(filterDraftGames(GAMES, { ...ALL, onlyIds: new Set(["c"]) }).map((g) => g.id)).toEqual(["c"]);
  });

  it("lists really-want games first and can't-go games last", () => {
    const prefs = { b: "want", c: "cant" };
    expect(filterDraftGames(GAMES, { ...ALL, prefs }).map((g) => g.id)).toEqual(["b", "a", "c"]);
  });

  it("treats an empty search as no filter", () => {
    expect(opponentMatches("Boston Red Sox", "   ")).toBe(true);
    expect(filterDraftGames(GAMES, ALL).map((g) => g.id)).toEqual(["a", "b", "c"]);
  });

  it("counts the games a member will end up with from the pick order", () => {
    const order = [
      { userId: "me", name: "Dan" },
      { userId: "x", name: "A" },
      { userId: "me", name: "Dan" },
      { userId: "x", name: "A" },
      { userId: "me", name: "Dan" },
      { userId: "y", name: "B" },
    ];
    expect(shareTotal(order, "me")).toBe(3);
    expect(shareTotal(order, "x")).toBe(2);
    expect(shareTotal(order, "y")).toBe(1);
    expect(shareTotal(order, "nobody")).toBe(0);
  });
});
