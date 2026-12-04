import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Check, ChevronDown, KeyRound, LayoutGrid, Plus } from "lucide-react";
import { useState } from "react";
import { TeamBadge } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { GROUP_SECTIONS, isGlobalPath, MEMBER_ONLY_SECTIONS, rememberGroupSelection } from "@/lib/current-group";
import type { useCurrentGroup } from "@/lib/current-group";

type Current = ReturnType<typeof useCurrentGroup>;
type Listed = Current["groups"][number];

export function chipLabel(g: Pick<Listed, "name" | "team" | "section">) {
  return [g.name, g.team, g.section ? `Sec ${g.section}` : null].filter(Boolean).join(" · ");
}

/** Pulls the code out of a pasted invite link or returns the code as typed. */
export function inviteCodeFrom(input: string) {
  const t = input.trim();
  const m = /\/join\/([^/?#\s]+)/.exec(t);
  return (m?.[1] ?? t).replace(/[^a-zA-Z0-9_-]/g, "");
}

export function JoinCodeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const code = inviteCodeFrom(value);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Join with a code</DialogTitle>
          <DialogDescription>Paste the invite link or type the code someone sent you.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!code) return;
            onOpenChange(false);
            void navigate({ to: "/join/$code", params: { code } });
          }}
          className="space-y-4"
        >
          <Input autoFocus aria-label="Invite link or code" placeholder="Invite code" value={value} onChange={(e) => setValue(e.target.value)} />
          <DialogFooter><Button type="submit" className="w-full" disabled={!code}>Continue</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The chip next to the logo: current group, its team and section; always opens. */
export function GroupSwitcher({ current, allView, onHero = false }: { current: Current; allView: boolean; onHero?: boolean }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [joinOpen, setJoinOpen] = useState(false);
  const { groups } = current;
  const group = allView ? null : current.group;

  function go(target: Listed) {
    const targetMember = target.roles.some((r) => r !== "friend");
    // On global pages (chat, notifications, profile) picking a group only changes the selection.
    if (isGlobalPath(pathname)) {
      rememberGroupSelection(target.id);
      return void navigate({ to: ".", search: (p: Record<string, unknown>) => ({ ...p, group: target.id }) } as never);
    }
    const section = /^\/g\/[^/]+\/([^/]+)/.exec(pathname)?.[1] ?? (pathname === "/games" ? "games" : pathname === "/trades" ? "trades" : undefined);
    const keep = section && (GROUP_SECTIONS as readonly string[]).includes(section) && (targetMember || !MEMBER_ONLY_SECTIONS.has(section));
    const finalSection = keep ? section : null;
    if (finalSection) return void navigate({ to: `/g/$groupId/${finalSection}` as "/g/$groupId/trades", params: { groupId: target.id } });
    void navigate({ to: "/g/$groupId", params: { groupId: target.id } });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={`flex min-w-0 max-w-full items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-sm font-semibold transition ${onHero ? "bg-black/45 text-chalk ring-1 ring-white/25 backdrop-blur-sm hover:bg-black/60" : "bg-secondary text-foreground hover:bg-secondary/70"}`}
          aria-label={group ? `Current group: ${chipLabel(group)}. Switch group` : allView ? "Viewing all groups. Switch group" : "Choose a group"}
        >
          {allView && <span className="grid size-[22px] shrink-0 place-items-center rounded-full bg-background/60"><LayoutGrid className="size-3.5" /></span>}
          {group && <TeamBadge leagueId={group.leagueId} colors={group.colors} size={22} className="shrink-0" />}
          <span className="min-w-0 truncate">{group ? group.name : allView ? "All groups" : "Groups"}</span>
          <ChevronDown className="size-3.5 shrink-0" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          {groups.map((g) => (
            <DropdownMenuItem key={g.id} onSelect={() => go(g)} className="gap-2.5">
              <TeamBadge leagueId={g.leagueId} colors={g.colors} size={26} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{g.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{[g.team, g.section ? `Sec ${g.section}` : null].filter(Boolean).join(" · ")}</span>
              </span>
              {g.id === group?.id && <Check className="size-4 shrink-0 text-primary" />}
            </DropdownMenuItem>
          ))}
          {groups.length > 0 && <DropdownMenuSeparator />}
          {groups.length >= 2 && (
            <DropdownMenuItem asChild>
              <Link to="/groups"><LayoutGrid /> <span className="flex-1">All groups</span>{allView && <Check className="size-4 shrink-0 text-primary" />}</Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link to="/groups/new"><Plus /> New group</Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setJoinOpen(true)}>
            <KeyRound /> Join with a code
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <JoinCodeDialog open={joinOpen} onOpenChange={setJoinOpen} />
    </>
  );
}
