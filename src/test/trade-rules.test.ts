import { describe, expect, it } from "vitest";
import {
  directMessageBlocked,
  tradeSeatsLocked,
  tradeTermsError,
  type TradeTerms,
} from "@/lib/rules";

const base: TradeTerms = {
  myGameIds: ["mine"],
  theirGameIds: ["theirs"],
  cashCents: 0,
  cashFrom: null,
};

describe("trade terms", () => {
  it("allows games for games without cash", () => {
    expect(tradeTermsError({ ...base })).toBeNull();
  });

  it("allows games for nothing on the other side", () => {
    expect(tradeTermsError({ ...base, theirGameIds: [] })).toBeNull();
    expect(tradeTermsError({ ...base, myGameIds: [] })).toBeNull();
  });

  it("rejects a completely empty trade", () => {
    expect(tradeTermsError({ myGameIds: [], theirGameIds: [], cashCents: 0, cashFrom: null })).toBe(
      "Choose at least one game or add cash",
    );
  });

  it("requires a payer for $25 cash", () => {
    expect(tradeTermsError({ ...base, cashCents: 2500, cashFrom: null })).toBe(
      "Choose who pays the cash",
    );
    expect(tradeTermsError({ ...base, cashCents: 2500, cashFrom: "recipient" })).toBeNull();
  });

  it("does not allow a payer when no cash is included", () => {
    expect(tradeTermsError({ ...base, cashFrom: "proposer" })).toBe("Cash needs an amount");
  });

  it("rejects duplicate games and games on both sides", () => {
    expect(tradeTermsError({ ...base, myGameIds: ["a", "a"] })).toBe("Choose each game only once");
    expect(
      tradeTermsError({
        myGameIds: ["same"],
        theirGameIds: ["same"],
        cashCents: 0,
        cashFrom: null,
      }),
    ).toBe("The same game can't be on both sides");
  });

  it("locks a proposed seat when it is already in an active offer", () => {
    expect(tradeSeatsLocked(["1", "2"], ["2"])).toBe(true);
    expect(tradeSeatsLocked(["1", "2"], ["3"])).toBe(false);
  });

  it("stops private messages when either person has blocked the other", () => {
    expect(directMessageBlocked(true, false)).toBe(true);
    expect(directMessageBlocked(false, true)).toBe(true);
    expect(directMessageBlocked(false, false)).toBe(false);
  });
});
