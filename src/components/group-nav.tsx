import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export function GroupBack() {
  return (
    <Link to="/groups" aria-label="Back to groups" className="-ml-1 p-1">
      <ArrowLeft className="size-5" />
    </Link>
  );
}

export function GroupTabs({ groupId, isMember, isAdmin }: { groupId: string; isMember: boolean; isAdmin: boolean }) {
  const tabs = [
    { to: "/g/$groupId" as const, label: "Season", show: true },
    { to: "/g/$groupId/prefs" as const, label: "Preferences", show: true },
    { to: "/g/$groupId/circles" as const, label: "Circles", show: true },
    { to: "/g/$groupId/chat" as const, label: "Chat", show: isMember },
    { to: "/g/$groupId/trades" as const, label: "Trades", show: isMember },
    { to: "/g/$groupId/ledger" as const, label: "Ledger", show: isMember },
    { to: "/g/$groupId/draft" as const, label: "Draft", show: isMember },
    { to: "/g/$groupId/assign" as const, label: "Assign", show: isAdmin },
    { to: "/g/$groupId/setup" as const, label: "Setup", show: isAdmin },
  ].filter((t) => t.show);
  return (
    <div className="-mx-4 mb-5 overflow-x-auto px-4">
      <div className="flex w-max gap-1 rounded-full bg-secondary p-1">
        {tabs.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            params={{ groupId }}
            activeOptions={{ exact: true, includeSearch: false }}
            className="rounded-full px-4 py-1.5 text-sm font-semibold text-secondary-foreground"
            activeProps={{ className: "bg-card shadow-card text-foreground" }}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
