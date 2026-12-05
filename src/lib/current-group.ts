import { useEffect, useState } from "react";
import { useParams, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { groupsQuery, meQuery } from "./queries";
import { setLastGroup } from "./nav.functions";
import { getEmulatedUser } from "./emulation-state";

const KEY = "rowbird:last-group";
const groupStorage = () => getEmulatedUser() ? window.sessionStorage : window.localStorage;

function useHydrated() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}

export function readStoredGroup(): string | null {
  try {
    return groupStorage().getItem(KEY);
  } catch {
    return null;
  }
}

/** Sections that exist in every group; switching groups keeps the one you are on. */
export const GROUP_SECTIONS = ["games", "trades", "circles", "offers", "ledger", "assign", "setup", "prefs", "draft"] as const;
export const MEMBER_ONLY_SECTIONS = new Set(["games", "trades", "circles", "ledger", "assign", "setup", "prefs", "draft"]);

/**
 * The group the app is built around right now: the one in the URL (or passed by a page such as an
 * offer), otherwise the last one used. Opening any group remembers it on this device and on the profile.
 */
export function useCurrentGroup(explicit?: string | null) {
  const params = useParams({ strict: false }) as { groupId?: string };
  const searchGroup = useRouterState({ select: (s) => (s.location.search as Record<string, unknown>)["group"] });
  const hydrated = useHydrated();
  const { data: groups } = useQuery(groupsQuery());
  const { data: me } = useQuery(meQuery());
  const remember = useServerFn(setLastGroup);

  const fromPage = explicit ?? params.groupId ?? (typeof searchGroup === "string" ? searchGroup : null);
  const known = (id: string | null | undefined) => !!id && (groups ?? []).some((g) => g.id === id);
  const stored = hydrated ? readStoredGroup() : null;
  const id =
    (fromPage && (groups === undefined || known(fromPage)) ? fromPage : null) ??
    (known(stored) ? stored : null) ??
    (known(me?.last_group_id) ? me?.last_group_id ?? null : null) ??
    groups?.[0]?.id ??
    null;

  useEffect(() => {
    if (!fromPage || !known(fromPage)) return;
    try {
      groupStorage().setItem(KEY, fromPage);
    } catch {
      // Private mode: the profile still remembers it.
    }
    if (!getEmulatedUser() && me && me.last_group_id !== fromPage) void remember({ data: { groupId: fromPage } }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromPage, groups, me?.last_group_id]);

  const group = (groups ?? []).find((g) => g.id === id) ?? null;
  const isMember = !!group?.roles.some((r) => r !== "friend");
  const isAdmin = !!group?.roles.some((r) => r === "owner" || r === "admin");
  return { groupId: id, group, groups: groups ?? [], isMember, isAdmin };
}

/** Pages that cover every group at once; the nav and switcher stay in "All groups" there. */
export const ALL_GROUP_PATHS = new Set(["/groups", "/games", "/trades"]);
export function isAllGroupsPath(pathname: string) {
  return ALL_GROUP_PATHS.has(pathname.replace(/\/$/, "") || "/");
}

/** Global pages (chat, notifications, profile menu pages) keep whatever the switcher last showed. */
export function isGlobalPath(pathname: string) {
  return /^\/(chat|notifications|profile|admin)(\/|$)/.test(pathname);
}

const ALL_KEY = "rowbird:view-all";

/** True when the switcher should show All groups: on an all-groups page, or on a global page reached from one. */
export function useAllGroupsView(pathname: string, groupCount: number, hasExplicitGroup: boolean) {
  const hydrated = useHydrated();
  const onAll = isAllGroupsPath(pathname);
  const global = isGlobalPath(pathname) && !hasExplicitGroup;
  useEffect(() => {
    if (global) return;
    try { groupStorage().setItem(ALL_KEY, onAll ? "1" : "0"); } catch { /* private mode */ }
  }, [onAll, global]);
  if (groupCount < 2) return false;
  if (onAll) return true;
  if (!global || !hydrated) return false;
  try { return groupStorage().getItem(ALL_KEY) === "1"; } catch { return false; }
}

/** Picking a group from a global page: remember it and leave All groups. */
export function rememberGroupSelection(groupId: string) {
  try {
    groupStorage().setItem(KEY, groupId);
    groupStorage().setItem(ALL_KEY, "0");
  } catch { /* private mode */ }
}
