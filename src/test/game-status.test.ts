import { describe, expect, it } from "vitest";
import { actionConflict, gameActionState, matchesLookingFor, switchPrompt, visibleBoardPosts } from "@/lib/game-status";

const base = { gameId: "g1", holderId: "me", offers: [], posts: [], swaps: [] };

describe("one thing at a time", () => {
  it("reads each state", () => {
    expect(gameActionState(base)).toBeNull();
    expect(gameActionState({ ...base, offers: [{ team_game_id: "g1", holder_id: "me", status: "open" }] })).toBe("offer");
    expect(gameActionState({ ...base, posts: [{ gameId: "g1", userId: "me" }] })).toBe("post");
    expect(gameActionState({ ...base, swaps: [{ gameId: "g1", holderId: "me" }] })).toBe("swap");
  });
  it("ignores other holders, other games and awarded offers", () => {
    expect(gameActionState({ ...base, posts: [{ gameId: "g1", userId: "you" }], swaps: [{ gameId: "g2", holderId: "me" }], offers: [{ team_game_id: "g1", holder_id: "me", status: "awarded" }] })).toBeNull();
  });
  it("every different pair conflicts; the same state does not", () => {
    const kinds = ["offer", "post", "swap"] as const;
    for (const a of kinds) for (const b of kinds) expect(actionConflict(a, b)).toBe(a === b ? null : a);
    for (const b of kinds) expect(actionConflict(null, b)).toBeNull();
  });
  it("asks to switch in plain words", () => {
    expect(switchPrompt("post", "offer")).toBe("This game is open to trades. Close that and offer it up instead?");
  });
});

describe("looking for", () => {
  const sat = { startsAt: "2027-01-09T23:00:00Z", opponent: "Boston Bruins" }; // Sat Jan 9, 6pm ET
  const tue = { startsAt: "2027-01-13T00:00:00Z", opponent: "Utah Mammoth" }; // Tue Jan 12, 7pm ET
  it("matches each quick pick", () => {
    expect(matchesLookingFor(tue, { kind: "any" })).toBe(true);
    expect(matchesLookingFor(sat, { kind: "weekend" })).toBe(true);
    expect(matchesLookingFor(tue, { kind: "weekend" })).toBe(false);
    expect(matchesLookingFor(sat, { kind: "opponent", opponent: "Boston Bruins" })).toBe(true);
    expect(matchesLookingFor(tue, { kind: "opponent", opponent: "Boston Bruins" })).toBe(false);
    expect(matchesLookingFor({ startsAt: "2027-02-01T03:00:00Z", opponent: "x" }, { kind: "month", month: "2027-01" })).toBe(true);
    expect(matchesLookingFor(sat, null)).toBe(false);
  });
});

describe("open to trades visibility", () => {
  const posts = [{ id: "p1" }];
  it("group members see board posts", () => {
    expect(visibleBoardPosts(["member"], posts)).toEqual(posts);
    expect(visibleBoardPosts(["admin"], posts)).toEqual(posts);
  });
  it("friends and circle contacts never do", () => {
    expect(visibleBoardPosts(["friend"], posts)).toEqual([]);
    expect(visibleBoardPosts([], posts)).toEqual([]);
  });
});
