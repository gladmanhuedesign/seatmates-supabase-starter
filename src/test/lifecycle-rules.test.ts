import { describe, expect, it } from "vitest";
import { calendarDayChoice, draftScheduleAlert, scheduledDraftDue, splitDues, tradeCompletionReady, validPlannedSize } from "@/lib/rules";
import { mergeChatMessages } from "@/lib/chat-history";
import type { ChatMessageView } from "@/lib/chat-types";

describe("editable group size", () => {
  it("allows four members to reduce the planned size from five to four", () => {
    expect(validPlannedSize(4, 4)).toBe(true);
    expect(validPlannedSize(3, 4)).toBe(false);
  });
  it("equal rebalance divides season dues across all planned places", () => {
    expect(splitDues(1200000, [1, 1, 1, 1])).toEqual([300000, 300000, 300000, 300000]);
  });
});

describe("scheduled drafts", () => {
  it("becomes due at the scheduled time, not earlier", () => {
    const start = "2026-11-28T18:00:00Z";
    expect(scheduledDraftDue(start, Date.parse("2026-11-28T17:59:59Z"))).toBe(false);
    expect(scheduledDraftDue(start, Date.parse(start))).toBe(true);
    expect(scheduledDraftDue(null, Date.parse(start))).toBe(false);
  });

  it("alerts for the first scheduled time and every changed time, but not an unchanged save", () => {
    const first = "2026-12-01T18:00:00Z";
    const moved = "2026-12-02T20:30:00Z";
    expect(draftScheduleAlert(null, first)).toBe("scheduled");
    expect(draftScheduleAlert(first, moved)).toBe("rescheduled");
    expect(draftScheduleAlert(first, first)).toBeNull();
    expect(draftScheduleAlert(first, null)).toBeNull();
  });
});

describe("trade completion", () => {
  it("does not complete until both people confirm ticket receipt", () => {
    expect(tradeCompletionReady(true, false, 0, false, false)).toBe(false);
    expect(tradeCompletionReady(false, true, 0, false, false)).toBe(false);
    expect(tradeCompletionReady(true, true, 0, false, false)).toBe(true);
  });
  it("requires cash sent and received confirmation for a cash trade", () => {
    expect(tradeCompletionReady(true, true, 2500, false, false)).toBe(false);
    expect(tradeCompletionReady(true, true, 2500, true, false)).toBe(false);
    expect(tradeCompletionReady(true, true, 2500, false, true)).toBe(false);
    expect(tradeCompletionReady(true, true, 2500, true, true)).toBe(true);
  });
});

describe("doubleheaders", () => {
  it("offers both games rather than opening only the first", () => {
    const games = [{ id: "afternoon" }, { id: "evening" }];
    expect(calendarDayChoice(games)).toEqual({ direct: null, choices: games });
    expect(calendarDayChoice([games[1] ?? { id: "missing" }]).direct?.id).toBe("evening");
  });
});

describe("chat history", () => {
  const message = (id: string, createdAt: string): ChatMessageView => ({ id, createdAt, body: id, kind: "user", senderId: null, senderName: "Member", senderAvatar: null, actionLabel: null, tradeId: null });
  it("keeps older messages when a live page refresh overlaps history", () => {
    const old = message("old", "2026-11-27T18:00:00Z");
    const overlap = message("overlap", "2026-11-27T18:01:00Z");
    const latest = message("new", "2026-11-27T18:02:00Z");
    expect(mergeChatMessages([old, overlap], [overlap, latest]).map((m) => m.id)).toEqual(["old", "overlap", "new"]);
  });
});