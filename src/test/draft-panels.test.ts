import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useDraftPanels } from "@/hooks/use-draft-panels";
import {
  collapsedKey,
  emptyCollapsed,
  parseCollapsed,
  serializeCollapsed,
  togglePanel,
} from "@/lib/draft-panels";

const GROUP = "group-1";
const OTHER = "group-2";

beforeEach(() => {
  localStorage.clear();
});

describe("draft panel collapse state", () => {
  it("starts with every panel open", () => {
    expect(emptyCollapsed()).toEqual({ weekday: false, favorites: false, picks: false });
    expect(parseCollapsed(null)).toEqual(emptyCollapsed());
  });

  it("keeps only the panels that were actually collapsed", () => {
    const saved = serializeCollapsed({ ...emptyCollapsed(), picks: true });
    expect(parseCollapsed(saved)).toEqual({ weekday: false, favorites: false, picks: true });
  });

  it("ignores unknown entries and unreadable storage", () => {
    expect(parseCollapsed('{"picks":true,"feed":true,"nonsense":1}')).toEqual({
      weekday: false,
      favorites: false,
      picks: true,
    });
    expect(parseCollapsed("not json")).toEqual(emptyCollapsed());
    expect(parseCollapsed("[]")).toEqual(emptyCollapsed());
  });

  it("flips one panel without touching the others", () => {
    const before = emptyCollapsed();
    const after = togglePanel(before, "favorites");
    expect(after).toEqual({ weekday: false, favorites: true, picks: false });
    expect(before.favorites).toBe(false);
    expect(togglePanel(after, "favorites")).toEqual(emptyCollapsed());
  });

  it("remembers per group on this device", () => {
    const { result } = renderHook(() => useDraftPanels(GROUP));
    expect(result.current.collapsed).toEqual(emptyCollapsed());

    act(() => result.current.toggle("weekday"));
    expect(result.current.collapsed.weekday).toBe(true);
    expect(JSON.parse(localStorage.getItem(collapsedKey(GROUP)) ?? "{}")).toMatchObject({
      weekday: true,
    });

    // Re-entering the same draft starts with that panel still collapsed.
    const again = renderHook(() => useDraftPanels(GROUP));
    expect(again.result.current.collapsed.weekday).toBe(true);

    // A different group is unaffected.
    const other = renderHook(() => useDraftPanels(OTHER));
    expect(other.result.current.collapsed.weekday).toBe(false);
  });
});
