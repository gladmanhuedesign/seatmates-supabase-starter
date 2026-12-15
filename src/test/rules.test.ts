import { describe, expect, it } from "vitest";
import { groupPeopleSchema, splitRosterReady, preferenceHomeState, handoffRecordEffects } from "@/lib/rules";

describe("preference completion on Home", () => {
  const pending = { isMember: true, isAdmin: false, submitted: false, assignStartedAt: null, hasAssignments: false, gameCount: 41 };
  it("prompts members before assignment even while the roster is filling", () => {
    expect(preferenceHomeState(pending).showPrompt).toBe(true);
  });
  it("dismisses a member's prompt and panel after they mark done", () => {
    expect(preferenceHomeState({ ...pending, submitted: true })).toEqual({ showPrompt: false, showProgress: false });
  });
  it("keeps completion progress for admins after their own submission", () => {
    expect(preferenceHomeState({ ...pending, isAdmin: true, submitted: true })).toEqual({ showPrompt: false, showProgress: true });
  });
  it("does not prompt once assignment starts", () => {
    expect(preferenceHomeState({ ...pending, assignStartedAt: "2026-12-04T19:52:00Z" }).showPrompt).toBe(false);
  });
  it("does not prompt after games are assigned", () => {
    expect(preferenceHomeState({ ...pending, hasAssignments: true }).showPrompt).toBe(false);
  });
  it("does not ask friends or an empty plan for preferences", () => {
    expect(preferenceHomeState({ ...pending, isMember: false }).showPrompt).toBe(false);
    expect(preferenceHomeState({ ...pending, gameCount: 0 }).showPrompt).toBe(false);
  });
});

describe("group people", () => {
  it("waits for all planned people before dealing games", () => {
    expect(splitRosterReady(4, 1)).toBe(false);
    expect(splitRosterReady(4, 4)).toBe(true);
  });
  it("counts the creator among the people splitting the plan", () => {
    const invitees = ["a", "b", "c"].map((name) => ({ name, email: `${name}@example.com` }));
    expect(groupPeopleSchema.safeParse({ peopleCount: 4, invitees }).success).toBe(true);
    expect(groupPeopleSchema.safeParse({ peopleCount: 3, invitees }).success).toBe(false);
  });
  it("keeps unnamed places available for shared-link invitations", () => {
    expect(groupPeopleSchema.parse({ peopleCount: 4, invitees: [] }).peopleCount).toBe(4);
  });
  it("does not invite the same email twice", () => {
    expect(groupPeopleSchema.safeParse({ peopleCount: 3, invitees: [{ name: "A", email: "A@example.com" }, { name: "B", email: "a@example.com" }] }).success).toBe(false);
  });
});
import {
  buildSelectedTiers,
  buildTiers,
  initialHandoffStatus,
  isPaymentLapsed,
  needsUnclaimedWarning,
  nextHandoffStatus,
  offerOrderFor,
  openedTierCount,
  paymentWindowHours,
  seatsToMove,
  splitDues,
  TIER_LABELS,
  tierWindowHours,
} from "@/lib/rules";

describe("tier windows", () => {
  it("defaults to 24 hours when the game is far away", () => {
    expect(tierWindowHours(24 * 10)).toBe(24);
  });
  it("gets shorter as the game gets closer", () => {
    expect(tierWindowHours(40)).toBe(10);
  });
  it("never drops below one hour", () => {
    expect(tierWindowHours(2)).toBe(1);
  });
});

describe("payment window", () => {
  it("is 4 hours by default", () => {
    expect(paymentWindowHours(72)).toBe(4);
  });
  it("is 1 hour within a day of the game", () => {
    expect(paymentWindowHours(20)).toBe(1);
  });
});

describe("offer tiers", () => {
  it("goes inner circle, then group members, then outer circles, each person once, never the holder", () => {
    const tiers = buildTiers(
      ["inner", "group", "outer"],
      { inner: ["a", "b"], group: ["holder", "b", "c"], outer: ["c", "d"] },
      "holder",
    );
    expect(tiers.map((t) => t.userIds)).toEqual([["a", "b"], ["c"], ["d"]]);
  });
  it("follows the holder's changed order and drops empty tiers", () => {
    const tiers = buildTiers(["group", "inner", "outer"], { inner: [], group: ["c"], outer: ["d"] }, "h");
    expect(tiers.map((t) => t.source)).toEqual(["group", "outer"]);
  });
  it("names the third tier the group-wide circle", () => {
    expect(TIER_LABELS.outer).toBe("Group-wide circle");
  });
  it("puts every picked group first, in the default order", () => {
    expect(offerOrderFor(["group", "outer"])).toEqual(["group", "outer", "inner"]);
    expect(offerOrderFor(["outer", "inner"])).toEqual(["inner", "outer", "group"]);
    expect(offerOrderFor(["inner", "group", "outer"])).toEqual(["inner", "group", "outer"]);
  });
  it("opens every picked tier at once, and stops at the first unpicked one", () => {
    const built = buildTiers(offerOrderFor(["inner", "outer"]), { inner: ["a"], group: ["b"], outer: ["c"] }, "h");
    expect(built.map((t) => t.source)).toEqual(["inner", "outer", "group"]);
    expect(openedTierCount(built, ["inner", "outer"])).toBe(2);
    expect(openedTierCount(built, ["inner"])).toBe(1);
    expect(openedTierCount(built, ["group"])).toBe(0);
  });
  it("drops an empty picked tier from the opened block", () => {
    const built = buildTiers(offerOrderFor(["inner", "group"]), { inner: [], group: ["b"], outer: ["c"] }, "h");
    expect(built.map((t) => t.source)).toEqual(["group", "outer"]);
    expect(openedTierCount(built, ["inner", "group"])).toBe(1);
  });
  it("opens exact inner-circle and group-member subsets only", () => {
    const built = buildSelectedTiers(
      { innerUserIds: ["a"], groupUserIds: ["c"], includeOuter: false },
      { inner: ["a", "b"], group: ["b", "c"], outer: ["d"] },
      "h",
    );
    expect(built.map((t) => ({ source: t.source, userIds: t.userIds }))).toEqual([
      { source: "inner", userIds: ["a"] },
      { source: "group", userIds: ["c"] },
    ]);
  });
  it("opens the whole outer audience while notifying overlapping people only once", () => {
    const built = buildSelectedTiers(
      { innerUserIds: ["a"], groupUserIds: [], includeOuter: true },
      { inner: ["a"], group: ["c"], outer: ["a", "b", "b"] },
      "h",
    );
    expect(built.map((t) => t.userIds)).toEqual([["a"], ["b"]]);
  });
  it("excludes existing recipients but preserves their original offer access", () => {
    const built = buildSelectedTiers(
      { innerUserIds: ["a", "b"], groupUserIds: ["b", "c"], includeOuter: false },
      { inner: ["a", "b"], group: ["b", "c"], outer: [] },
      "h",
      ["a"],
    );
    expect(built.map((t) => t.userIds)).toEqual([["b"], ["c"]]);
  });
});

describe("dues split by share", () => {
  it("splits the season cost by share weight", () => {
    expect(splitDues(800000, [1, 1, 2])).toEqual([200000, 200000, 400000]);
  });
  it("adds up exactly to the season cost", () => {
    const dues = splitDues(100001, [1, 1, 1]);
    expect(dues.reduce((a, b) => a + b, 0)).toBe(100001);
  });
});

describe("handoff flow", () => {
  it("free games skip payment", () => {
    expect(initialHandoffStatus(0)).toBe("awaiting_transfer");
    expect(initialHandoffStatus(5000)).toBe("awaiting_payment");
  });
  it("runs paid -> confirmed -> transferred -> accepted in order only", () => {
    expect(nextHandoffStatus("awaiting_payment", "mark_sent")).toBe("payment_sent");
    expect(nextHandoffStatus("payment_sent", "confirm_paid")).toBe("awaiting_transfer");
    expect(nextHandoffStatus("awaiting_transfer", "mark_transferred")).toBe("transferred");
    expect(nextHandoffStatus("transferred", "accept")).toBe("complete");
  });
  it("can't skip or repeat a step", () => {
    expect(nextHandoffStatus("awaiting_payment", "mark_transferred")).toBeNull();
    expect(nextHandoffStatus("complete", "accept")).toBeNull();
  });
  it("'Haven't received it' sends the buyer back to paying", () => {
    expect(nextHandoffStatus("payment_sent", "deny_paid")).toBe("awaiting_payment");
  });
  it("lapses an award when the payment timer runs out", () => {
    const now = Date.parse("2027-04-01T12:00:00Z");
    expect(isPaymentLapsed("awaiting_payment", "2027-04-01T11:59:00Z", now)).toBe(true);
    expect(isPaymentLapsed("awaiting_payment", "2027-04-01T13:00:00Z", now)).toBe(false);
    expect(isPaymentLapsed("payment_sent", "2027-04-01T11:59:00Z", now)).toBe(false);
  });
});

describe("seat splits", () => {
  it("moves only the offered seats the seller still holds", () => {
    expect(seatsToMove(["1", "2"], ["1", "2", "3", "4"])).toEqual(["1", "2"]);
    expect(seatsToMove(["1", "2"], ["2", "3"])).toEqual(["2"]);
  });
});

describe("unclaimed warning", () => {
  it("warns when nobody has claimed and the game is within 48 hours", () => {
    expect(needsUnclaimedWarning("open", 0, 30)).toBe(true);
    expect(needsUnclaimedWarning("open", 1, 30)).toBe(false);
    expect(needsUnclaimedWarning("open", 0, 100)).toBe(false);
  });
});

import { currentSeason } from "@/lib/rules";
describe("currentSeason", () => {
  it("MLB uses this year until November, then next year", () => {
    expect(currentSeason("mlb", new Date("2026-06-01T00:00:00Z"))).toBe("2026");
    expect(currentSeason("mlb", new Date("2026-11-27T00:00:00Z"))).toBe("2027");
  });
  it("NBA spans two years and rolls over in July", () => {
    expect(currentSeason("nba", new Date("2026-11-27T00:00:00Z"))).toBe("2026-2027");
    expect(currentSeason("nba", new Date("2026-03-01T00:00:00Z"))).toBe("2025-2026");
  });
  it("NHL uses the start year", () => {
    expect(currentSeason("nhl", new Date("2026-11-27T00:00:00Z"))).toBe("2026");
    expect(currentSeason("nhl", new Date("2027-02-01T00:00:00Z"))).toBe("2026");
  });
});

import {
  allSubmitted,
  assignmentReady,
  balancedAssign,
  canAttend,
  draftOrder,
  gamesNobodyCanGo,
  isMarqueeOpponent,
  isWeekendGame,
  prefsEditable,
  canEditPreferences,
  quotaCounts,
  randomAssign,
  wantsGame,
  type AssignGame,
  type AssignMember,
  type Preference,
} from "@/lib/rules";

const game = (id: string, startsAt: string, opponentName = "Royals"): AssignGame => ({ id, startsAt, opponentName });
const equalPair: AssignMember[] = [
  { id: "a", shareWeight: 1 },
  { id: "b", shareWeight: 1 },
];
// Fri + Sat are weekend; Tue + Wed are not. Yankees and Rangers are big draws.
const fourGames: AssignGame[] = [
  game("apr-fri", "2027-04-02T23:05:00Z", "Yankees"),
  game("apr-tue", "2027-04-06T23:05:00Z", "Rangers"),
  game("may-sat", "2027-05-01T23:05:00Z", "Royals"),
  game("may-tue", "2027-05-04T23:05:00Z", "Royals"),
];
const heldBy = (assign: Record<string, string>, who: string, games: AssignGame[]) =>
  games.filter((g) => assign[g.id] === who);

describe("game counts by share", () => {
  it("splits the game count by share weight", () => {
    expect(quotaCounts([{ id: "a", shareWeight: 1 }, { id: "b", shareWeight: 1 }, { id: "c", shareWeight: 2 }], 8)).toEqual([2, 2, 4]);
  });
  it("hands the leftover game to the biggest share and adds up exactly", () => {
    const counts = quotaCounts([{ id: "a", shareWeight: 1 }, { id: "b", shareWeight: 1 }], 3);
    expect(counts).toEqual([2, 1]);
    expect(counts.reduce((x, y) => x + y, 0)).toBe(3);
  });
  it("gives nobody games when nobody has a share", () => {
    expect(quotaCounts([{ id: "a", shareWeight: 0 }], 5)).toEqual([0]);
  });
});

describe("auto assign", () => {
  it("splits games evenly when shares are equal", () => {
    const assign = balancedAssign(fourGames, equalPair);
    expect(heldBy(assign, "a", fourGames).length).toBe(2);
    expect(heldBy(assign, "b", fourGames).length).toBe(2);
  });
  it("gives each person one weekend game and one weekday game", () => {
    const assign = balancedAssign(fourGames, equalPair);
    for (const who of ["a", "b"]) {
      const mine = heldBy(assign, who, fourGames);
      expect(mine.filter((g) => isWeekendGame(g.startsAt)).length).toBe(1);
      expect(mine.filter((g) => !isWeekendGame(g.startsAt)).length).toBe(1);
    }
  });
  it("gives each person one big opponent", () => {
    const assign = balancedAssign(fourGames, equalPair);
    for (const who of ["a", "b"]) {
      expect(heldBy(assign, who, fourGames).filter((g) => isMarqueeOpponent(g.opponentName)).length).toBe(1);
    }
  });
  it("spreads games across the months", () => {
    const assign = balancedAssign(fourGames, equalPair);
    for (const who of ["a", "b"]) {
      const mine = heldBy(assign, who, fourGames);
      expect(mine.filter((g) => g.startsAt.startsWith("2027-04")).length).toBe(1);
      expect(mine.filter((g) => g.startsAt.startsWith("2027-05")).length).toBe(1);
    }
  });
  it("gives the bigger share more games", () => {
    const assign = balancedAssign(fourGames, [{ id: "a", shareWeight: 3 }, { id: "b", shareWeight: 1 }]);
    expect(heldBy(assign, "a", fourGames).length).toBe(3);
    expect(heldBy(assign, "b", fourGames).length).toBe(1);
  });
  it("is the same split every time", () => {
    expect(balancedAssign(fourGames, equalPair)).toEqual(balancedAssign(fourGames, equalPair));
  });
});

describe("random assign", () => {
  const twelve = Array.from({ length: 12 }, (_, i) => game(`g${i}`, `2027-04-${String(i + 1).padStart(2, "0")}T23:05:00Z`));
  const members: AssignMember[] = [
    { id: "a", shareWeight: 1 },
    { id: "b", shareWeight: 3 },
  ];
  it("gives everyone their proportional count", () => {
    const assign = randomAssign(twelve, members, 7);
    expect(heldBy(assign, "a", twelve).length).toBe(3);
    expect(heldBy(assign, "b", twelve).length).toBe(9);
  });
  it("assigns every game", () => {
    const assign = randomAssign(twelve, members, 7);
    expect(Object.keys(assign).length).toBe(12);
  });
  it("repeats with the same seed and changes with a different one", () => {
    expect(randomAssign(twelve, members, 7)).toEqual(randomAssign(twelve, members, 7));
    expect(randomAssign(twelve, members, 7)).not.toEqual(randomAssign(twelve, members, 8));
  });
});

describe("live draft order", () => {
  it("snakes back and forth with equal shares", () => {
    const members: AssignMember[] = [
      { id: "a", shareWeight: 1 },
      { id: "b", shareWeight: 1 },
      { id: "c", shareWeight: 1 },
    ];
    expect(draftOrder(members, 9)).toEqual(["a", "b", "c", "c", "b", "a", "a", "b", "c"]);
  });
  it("lets the bigger share pick more often", () => {
    const members: AssignMember[] = [
      { id: "a", shareWeight: 3 },
      { id: "b", shareWeight: 1 },
    ];
    const order = draftOrder(members, 8);
    expect(order.length).toBe(8);
    expect(order.filter((x) => x === "a").length).toBe(6);
    expect(order.filter((x) => x === "b").length).toBe(2);
  });
  it("picks nothing when there are no games", () => {
    expect(draftOrder([{ id: "a", shareWeight: 1 }], 0)).toEqual([]);
  });
});

const withPrefs = (m: AssignMember, prefs: Record<string, Preference>): AssignMember => ({ ...m, prefs });

describe("leaving a game unmarked", () => {
  it("means neutral: the member can go and didn't ask for it", () => {
    const m: AssignMember = { id: "a", shareWeight: 1 };
    expect(canAttend(m, "apr-fri")).toBe(true);
    expect(wantsGame(m, "apr-fri")).toBe(false);
  });
});

describe("can't go in the auto split", () => {
  it("keeps a game away from the person who said they can't go", () => {
    const members = [withPrefs({ id: "a", shareWeight: 1 }, { "apr-fri": "cant" }), { id: "b", shareWeight: 1 }];
    const assign = balancedAssign(fourGames, members);
    expect(assign["apr-fri"]).toBe("b");
    expect(heldBy(assign, "a", fourGames).length).toBe(2);
  });

  it("gives a wanted game to the person who asked for it, when shares are equal", () => {
    const members = [{ id: "a", shareWeight: 1 }, withPrefs({ id: "b", shareWeight: 1 }, { "apr-fri": "want" })];
    expect(balancedAssign(fourGames, members)["apr-fri"]).toBe("b");
  });

  it("sends a game to someone who can attend even when that breaks their share", () => {
    const members = [
      withPrefs({ id: "a", shareWeight: 3 }, { "apr-fri": "cant", "may-sat": "cant" }),
      { id: "b", shareWeight: 1 },
    ];
    const assign = balancedAssign(fourGames, members);
    const bGames = heldBy(assign, "b", fourGames);
    expect(bGames.length).toBe(2);
    expect(bGames.every((g) => isWeekendGame(g.startsAt))).toBe(true);
    expect(heldBy(assign, "a", fourGames).length).toBe(2);
  });

  it("still hands over a game nobody can go to, to whoever is furthest below their share", () => {
    const members = [
      withPrefs({ id: "a", shareWeight: 1 }, { "may-tue": "cant" }),
      withPrefs({ id: "b", shareWeight: 1 }, { "may-tue": "cant" }),
    ];
    const assign = balancedAssign(fourGames, members);
    expect(assign["may-tue"]).toBe("a");
    expect(heldBy(assign, "a", fourGames).length).toBe(2);
    expect(gamesNobodyCanGo(fourGames, members)).toEqual(["may-tue"]);
  });

  it("flags only the games everybody turned down", () => {
    const members = [withPrefs({ id: "a", shareWeight: 1 }, { "apr-fri": "cant" }), { id: "b", shareWeight: 1 }];
    expect(gamesNobodyCanGo(fourGames, members)).toEqual([]);
  });
});

describe("can't go in the random split", () => {
  const twelve = Array.from({ length: 12 }, (_, i) => game(`g${i}`, `2027-04-${String(i + 1).padStart(2, "0")}T23:05:00Z`));
  const cantFirstSix = (m: AssignMember): AssignMember =>
    withPrefs(m, Object.fromEntries(twelve.slice(0, 6).map((g) => [g.id, "cant" as Preference])));

  it("deals around a member's can't-go games and still gives them their share", () => {
    const members = [cantFirstSix({ id: "a", shareWeight: 1 }), { id: "b", shareWeight: 3 }];
    const assign = randomAssign(twelve, members, 7);
    expect(heldBy(assign, "a", twelve).length).toBe(3);
    expect(heldBy(assign, "a", twelve).some((g) => g.id.startsWith("g0") || Number(g.id.slice(1)) < 6)).toBe(false);
    expect(Object.keys(assign).length).toBe(12);
  });

  it("gives a member their only available game when there isn't enough room", () => {
    const cantAllButLast = withPrefs(
      { id: "a", shareWeight: 1 },
      Object.fromEntries(twelve.slice(0, 11).map((g) => [g.id, "cant" as Preference])),
    );
    const assign = randomAssign(twelve, [cantAllButLast, { id: "b", shareWeight: 3 }], 7);
    expect(assign["g11"]).toBe("a");
    expect(heldBy(assign, "a", twelve).length).toBe(3);
  });
});

describe("the answer window", () => {
  const now = Date.parse("2026-11-27T12:00:00Z");
  it("stays closed to changes once the admin starts handing games out", () => {
    expect(prefsEditable(null)).toBe(true);
    expect(prefsEditable("2026-11-27T12:00:00Z")).toBe(false);
  });
  it("allows inline changes only after at least one game has been assigned", () => {
    expect(canEditPreferences(null, false)).toBe(true);
    expect(canEditPreferences("2026-11-27T12:00:00Z", false)).toBe(false);
    expect(canEditPreferences("2026-11-27T12:00:00Z", true)).toBe(true);
  });
  it("won't open for the admin until everyone is done or the deadline passes", () => {
    expect(assignmentReady([true, false], "2027-01-01T00:00:00Z", now)).toBe(false);
    expect(assignmentReady([true, false], null, now)).toBe(false);
    expect(assignmentReady([], null, now)).toBe(false);
    expect(assignmentReady([true, true], null, now)).toBe(true);
    expect(assignmentReady([true, false], "2026-11-27T11:00:00Z", now)).toBe(true);
  });
  it("counts a member as done only when they say so", () => {
    expect(allSubmitted([true, true])).toBe(true);
    expect(allSubmitted([true, false])).toBe(false);
    expect(allSubmitted([])).toBe(false);
  });
});

describe("friend handoff records", () => { it("keeps seats and group money unchanged for friends", () => { expect(handoffRecordEffects(true)).toEqual({ moveSeats: false, writeLedger: false }); }); it("keeps member handoff behavior", () => { expect(handoffRecordEffects(false)).toEqual({ moveSeats: true, writeLedger: true }); }); });
