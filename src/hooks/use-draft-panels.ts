import { useCallback, useEffect, useState } from "react";
import {
  collapsedKey,
  emptyCollapsed,
  parseCollapsed,
  serializeCollapsed,
  type CollapsedMap,
  type PanelId,
} from "@/lib/draft-panels";

/**
 * Which draft side panels are collapsed, remembered per group on this device.
 * Starts fully open on the server and first client paint, then reads saved state.
 */
export function useDraftPanels(groupId: string) {
  const [collapsed, setCollapsed] = useState<CollapsedMap>(emptyCollapsed);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(collapsedKey(groupId));
    } catch {
      raw = null;
    }
    setCollapsed(parseCollapsed(raw));
    setHydrated(true);
  }, [groupId]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(collapsedKey(groupId), serializeCollapsed(collapsed));
    } catch {
      // Private mode / storage unavailable: collapse state just won't be remembered.
    }
  }, [collapsed, hydrated, groupId]);

  const toggle = useCallback((id: PanelId) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  return { collapsed, toggle };
}
