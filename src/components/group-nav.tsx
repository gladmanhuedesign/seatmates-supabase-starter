import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, ChevronDown, Settings2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { groupQuery } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function GroupBack() {
  return (
    <Link
      to="/groups"
      aria-label="Back to groups"
      className="group flex shrink-0 items-center gap-2"
    >
      <span className="grid size-9 place-items-center rounded-full bg-black/45 text-chalk ring-1 ring-white/30 backdrop-blur-sm transition group-hover:bg-black/60">
        <ArrowLeft className="size-5" />
      </span>
      <span className="text-sm font-semibold text-chalk drop-shadow-sm">to groups</span>
    </Link>
  );
}

export function GroupTabs({ groupId, isMember, isAdmin }: { groupId: string; isMember: boolean; isAdmin: boolean }) {
  const { data: group } = useQuery(groupQuery(groupId));
  const tabs = [
    { to: "/g/$groupId" as const, label: "Home", show: true },
    { to: "/g/$groupId/prefs" as const, label: "Game preferences", show: !group?.holdings.some((h) => h.holder_id) },
    { to: "/g/$groupId/trades" as const, label: "Trades", show: isMember },
    { to: "/g/$groupId/circles" as const, label: "Circles", show: true },
    { to: "/g/$groupId/ledger" as const, label: "Ledger", show: isAdmin },
  ].filter((t) => t.show);
  const manage = [
    { to: "/g/$groupId/draft" as const, label: "Live draft", show: isMember && !!group?.draftOpen },
    { to: "/g/$groupId/assign" as const, label: "Assign games", show: isAdmin },
    { to: "/g/$groupId/setup" as const, label: "Setup & invites", show: isAdmin },
  ].filter((t) => t.show);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const manageActive = manage.some((m) => pathname.endsWith(m.to.replace("/g/$groupId", "")));
  return (
    <div className="mb-5 flex items-center gap-2">
      <div className="-mx-4 min-w-0 flex-1 overflow-x-auto px-4">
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
      {manage.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant={manageActive ? "default" : "outline"} size="sm" className="shrink-0 rounded-full">
              <Settings2 /> {isAdmin ? "Manage" : "More"} <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {manage.map((m) => (
              <DropdownMenuItem key={m.to} asChild>
                <Link to={m.to} params={{ groupId }}>{m.label}</Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
