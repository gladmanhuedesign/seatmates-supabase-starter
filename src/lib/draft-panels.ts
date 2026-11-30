// Browser-safe helpers for which live-draft side panels are collapsed.
// Keep this module free of React and server imports so the route and tests can both use it.

/** The three collapsible panels in the draft room's summary column. */
export const PANEL_IDS = ["weekday", "favorites", "picks"] as const;

export type PanelId = (typeof PANEL_IDS)[number];

/** True means the panel is collapsed (hidden) for now. */
export type CollapsedMap = Record<PanelId, boolean>;

/** Every panel starts open. */
export function emptyCollapsed(): CollapsedMap {
  return { weekday: false, favorites: false, picks: false };
}

/** Collapsed panels are remembered per group, on this device only. */
export const collapsedKey = (groupId: string) => `rowbird:draft-panels:${groupId}`;

/** Read stored state back; anything unreadable or unknown means "open". */
export function parseCollapsed(raw: string | null | undefined): CollapsedMap {
  const out = emptyCollapsed();
  if (!raw) return out;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return out;
    const rec = parsed as Record<string, unknown>;
    for (const id of PANEL_IDS) if (rec[id] === true) out[id] = true;
  } catch {
    // Corrupt storage: fall back to everything open.
  }
  return out;
}

export const serializeCollapsed = (map: CollapsedMap) => JSON.stringify(map);

/** Flip one panel without touching the others. */
export function togglePanel(map: CollapsedMap, id: PanelId): CollapsedMap {
  return { ...map, [id]: !map[id] };
}
