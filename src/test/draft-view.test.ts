import { describe, expect, it } from "vitest";

import { autoPickChoice, clockLabel, filterDraftGames, opponentMatches, picksUntilTurn, shareTotal, slotsOfOrder } from "@/lib/draft-view";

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

describe("draft order strip", () => {
  // 3,3,2,2 games: snake rounds of A B C D / D C B A / A B
  const SNAKE = [
    { userId: "A" },
    { userId: "B" },
    { userId: "C" },
    { userId: "D" },
    { userId: "D" },
    { userId: "C" },
    { userId: "B" },
    { userId: "A" },
    { userId: "A" },
    { userId: "B" },
  ];

  it("marks where each round starts", () => {
    expect(slotsOfOrder(SNAKE).map((s) => s.round)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3]);
  });

  it("keeps rounds for a member who picks in only some of them", () => {
    const slots = slotsOfOrder(SNAKE);
    expect(slots.filter((s) => s.userId === "C").map((s) => s.round)).toEqual([1, 2]);
    expect(slots.filter((s) => s.userId === "A").map((s) => s.round)).toEqual([1, 2, 3]);
  });

  it("falls back to one round when the order isn't a clean snake sequence", () => {
    expect(slotsOfOrder([{ userId: "A" }, { userId: "A" }, { userId: "B" }]).map((s) => s.round)).toEqual([1, 1, 1]);
  });

  it("counts picks until my next turn", () => {
    expect(picksUntilTurn(SNAKE, 0, "A")).toBe(0);
    expect(picksUntilTurn(SNAKE, 1, "A")).toBe(6);
    expect(picksUntilTurn(SNAKE, 1, "D")).toBe(2);
    expect(picksUntilTurn(SNAKE, 8, "C")).toBeNull();
  });

  it("picks a wanted game for someone whose clock ran out", () => {
    const games = [
      { id: "early", startsAt: "2027-04-06T23:00:00Z" },
      { id: "wanted", startsAt: "2027-05-02T23:00:00Z" },
    ];
    expect(autoPickChoice(games, { wanted: "want" })).toBe("wanted");
  });

  it("takes the soonest game a member can go to when they want none", () => {
    const games = [
      { id: "later", startsAt: "2027-05-02T23:00:00Z" },
      { id: "soon", startsAt: "2027-04-06T23:00:00Z" },
      { id: "cant", startsAt: "2027-04-01T23:00:00Z" },
    ];
    expect(autoPickChoice(games, { cant: "cant" })).toBe("soon");
  });

  it("still picks something when every game is marked can't go", () => {
    const games = [
      { id: "b", startsAt: "2027-05-02T23:00:00Z" },
      { id: "a", startsAt: "2027-04-06T23:00:00Z" },
    ];
    expect(autoPickChoice(games, { a: "cant", b: "cant" })).toBe("a");
    expect(autoPickChoice([], {})).toBeNull();
  });

  it("shows the clock as minutes and seconds", () => {
    expect(clockLabel(24_000)).toBe("0:24");
    expect(clockLabel(60_000)).toBe("1:00");
    expect(clockLabel(61_000)).toBe("1:01");
    expect(clockLabel(-5_000)).toBe("0:00");
  });
});
