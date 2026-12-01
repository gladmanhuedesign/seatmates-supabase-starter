import { useCallback, useEffect, useState } from "react";

/**
 * Whether one section is open, remembered per key on this device.
 * Starts open on the server and first client paint, then reads saved state.
 */
export function useCollapse(storageKey: string, defaultOpen = true) {
  const [open, setOpen] = useState(defaultOpen);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(storageKey);
    } catch {
      raw = null;
    }
    if (raw === "0") setOpen(false);
    else if (raw === "1") setOpen(true);
    setHydrated(true);
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(storageKey, open ? "1" : "0");
    } catch {
      // Private mode / storage unavailable: open state just won't be remembered.
    }
  }, [open, hydrated, storageKey]);

  const toggle = useCallback(() => setOpen((v) => !v), []);

  return { open, toggle };
}
