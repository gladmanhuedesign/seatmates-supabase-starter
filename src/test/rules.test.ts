import { describe, expect, it } from "vitest";
import {
  buildTiers,
  initialHandoffStatus,
  isPaymentLapsed,
  needsUnclaimedWarning,
  nextHandoffStatus,
  paymentWindowHours,
  seatsToMove,
  splitDues,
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
