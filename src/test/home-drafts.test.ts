import { describe, expect, it } from "vitest";
import { draftCountdownLabel, HOME_DRAFT_WINDOW_MS, homeDraftCards, type HomeDraftSource } from "@/lib/home-drafts";

const NOW = Date.parse("2026-11-30T18:00:00Z");
const at = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

function draft(overrides: Partial<HomeDraftSource> = {}): HomeDraftSource {
  return {
    groupId: "group-1",
    groupName: "Kraken draft",
    teamName: "Seattle Kraken",
    leagueId: 12,
    colors: null,
    assignMethod: "draft",
    scheduledAt: at(60 * 60 * 1000),
    draftStatus: null,
    ...overrides,
  };
}

describe("Home draft visibility", () => {
  it("shows a scheduled draft exactly six hours before it starts, but not earlier", () => {
    expect(homeDraftCards([draft({ scheduledAt: at(HOME_DRAFT_WINDOW_MS) })], NOW)).toHaveLength(1);
    expect(homeDraftCards([draft({ scheduledAt: at(HOME_DRAFT_WINDOW_MS + 1) })], NOW)).toHaveLength(0);
  });

  it("features an open live draft even without a scheduled start", () => {
    const cards = homeDraftCards([draft({ scheduledAt: null, draftStatus: "open" })], NOW);
    expect(cards).toHaveLength(1);
    expect(cards[0]?.state).toBe("live");
  });

  it("does not show completed drafts or groups using another assignment method", () => {
    expect(homeDraftCards([draft({ draftStatus: "complete" })], NOW)).toHaveLength(0);
    expect(homeDraftCards([draft({ assignMethod: "random" })], NOW)).toHaveLength(0);
  });

  it("returns a card for every eligible group, with live drafts first", () => {
    const cards = homeDraftCards([
      draft({ groupId: "later", groupName: "Later", scheduledAt: at(2 * 60 * 60 * 1000) }),
      draft({ groupId: "live", groupName: "Live", draftStatus: "open", scheduledAt: null }),
      draft({ groupId: "sooner", groupName: "Sooner", scheduledAt: at(30 * 60 * 1000) }),
    ], NOW);
    expect(cards.map((card) => card.groupId)).toEqual(["live", "sooner", "later"]);
  });
});

describe("Home draft countdown", () => {
  it("counts down with hours, minutes and seconds", () => {
    expect(draftCountdownLabel(5 * 3600 * 1000 + 59 * 60 * 1000 + 8 * 1000)).toBe("5h 59m 08s");
    expect(draftCountdownLabel(4 * 60 * 1000 + 5 * 1000)).toBe("4m 05s");
    expect(draftCountdownLabel(900)).toBe("1s");
    expect(draftCountdownLabel(-1)).toBe("0s");
  });
});
