import { describe, expect, it } from "vitest";
import { initialSelection } from "@/components/trade-composer";

const data = {
  me: "me",
  games: [
    { game: { id: "g1" }, holders: [{ userId: "me", seats: ["1"] }] },
    { game: { id: "g2" }, holders: [{ userId: "a", seats: ["1"] }, { userId: "b", seats: ["2"] }] },
  ],
} as unknown as Parameters<typeof initialSelection>[0];

describe("initialSelection", () => {
  it("puts a game I hold on my side", () => {
    expect(initialSelection(data, "g1", undefined)).toEqual({ recipientId: undefined, mine: ["g1"], theirs: [] });
  });
  it("puts someone else's game on their side and picks them", () => {
    expect(initialSelection(data, "g2", undefined)).toEqual({ recipientId: "a", mine: [], theirs: ["g2"] });
  });
  it("prefers the named recipient when they hold it", () => {
    expect(initialSelection(data, "g2", "b").recipientId).toBe("b");
  });
});
