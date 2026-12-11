/** Which main navigation a signed-in person gets: members keep the group nav; friend-only users get Home · Chat · Notifications. */
export type NavMode = "member" | "friend" | "none";

export function navMode(input: { hasGroups: boolean; isFriend: boolean }): NavMode {
  if (input.hasGroups) return "member";
  return input.isFriend ? "friend" : "none";
}

export type FriendNavItem = { key: "home" | "chat" | "notifications"; label: string; to: "/friend" | "/friend/chat" | "/friend/notifications"; badge?: number };

export function friendNavItems(unread: number): FriendNavItem[] {
  return [
    { key: "home", label: "Home", to: "/friend" },
    { key: "chat", label: "Chat", to: "/friend/chat" },
    { key: "notifications", label: "Notifications", to: "/friend/notifications", badge: unread },
  ];
}
