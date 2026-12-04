import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Settings2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { groupQuery } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** The main nav and group switcher replaced the old "to groups" back button. */
export function GroupBack() {
  return null;
}

/**
 * The group's extra pages: "Manage" for admins (Ledger, Live draft, Assign games, Setup & invites)
 * and "More" for members. Game preferences shows while games aren't assigned yet.
 * The main nav covers Home, Games, Trades, Circles and Chat.
 */
export function GroupTabs({ groupId, isMember, isAdmin, title }: { groupId: string; isMember: boolean; isAdmin: boolean; title?: string }) {
  const { data: group } = useQuery(groupQuery(groupId));
  const unassigned = !group?.holdings.some((h) => h.holder_id);
  const manage = [
    { to: "/g/$groupId/prefs" as const, label: "Game preferences", show: isMember && unassigned },
    { to: "/g/$groupId/ledger" as const, label: "Ledger", show: isAdmin },
    { to: "/g/$groupId/draft" as const, label: "Live draft", show: isMember && !!group?.draftOpen },
    { to: "/g/$groupId/assign" as const, label: "Assign games", show: isAdmin },
    { to: "/g/$groupId/setup" as const, label: "Setup & invites", show: isAdmin },
  ].filter((t) => t.show);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const manageActive = manage.some((m) => pathname.endsWith(m.to.replace("/g/$groupId", "")));
  if (manage.length === 0 && !title) return null;
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      {title ? <h2 className="min-w-0 truncate font-display text-2xl font-bold">{title}</h2> : <span />}
      {manage.length > 0 && <DropdownMenu>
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
      </DropdownMenu>}
    </div>
  );
}
