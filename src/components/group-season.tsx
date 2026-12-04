import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Tag, Ticket, UserPlus } from "lucide-react";
import { Card } from "@/components/app-shell";
import { MemberAvatar } from "@/components/member-avatar";
import { groupActivityQuery } from "@/lib/queries";

type Member = { userId: string; name: string; avatar: string | null; color: number; shareWeight: number };

/** Games played vs left, and how each member is using their share of the season. */
export function SeasonScoreboard({ me, members, games, holdings }: {
  me: string;
  members: Member[];
  games: { id: string; starts_at: string; status: string }[];
  holdings: { team_game_id: string; holder_id: string | null }[];
}) {
  const live = games.filter((g) => g.status !== "cancelled");
  const cutoff = Date.now() - 4 * 3600 * 1000;
  const past = new Set(live.filter((g) => new Date(g.starts_at).getTime() < cutoff).map((g) => g.id));
  const played = past.size;
  const rows = members.filter((m) => m.shareWeight > 0).map((m) => {
    const held = new Set(holdings.filter((h) => h.holder_id === m.userId).map((h) => h.team_game_id));
    const used = [...held].filter((id) => past.has(id)).length;
    return { m, held: held.size, used };
  });

  return (
    <Card className="mb-3 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-display text-lg font-bold">Season</p>
        <p className="font-mono text-xs text-muted-foreground">{played} played · {live.length - played} left</p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-primary" style={{ width: `${live.length ? (played / live.length) * 100 : 0}%` }} />
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5">
        {rows.map(({ m, held, used }) => (
          <li key={m.userId} className="flex items-center gap-1.5 text-xs text-muted-foreground" title={`${m.userId === me ? "You" : m.name}: ${used} of ${held} games used`}>
            <MemberAvatar name={m.name} avatar={m.avatar} color={m.color} size={18} />
            <span className="font-mono">{used}/{held}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const ICON = { joined: UserPlus, offer: Tag, claimed: Ticket, trade: ArrowLeftRight } as const;

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m`;
  if (s < 86400) return `${Math.round(s / 3600)}h`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Recent offers, claims, trades and new members in this group. */
export function GroupActivity({ groupId }: { groupId: string }) {
  const { data, isPending, isError } = useQuery(groupActivityQuery(groupId));
  return (
    <Card className="mb-3 p-4">
      <p className="font-display text-lg font-bold">Activity</p>
      {isPending ? (
        <p className="mt-2 text-sm text-muted-foreground">Loading…</p>
      ) : isError ? (
        <p className="mt-2 text-sm text-muted-foreground">Couldn't load activity.</p>
      ) : !data.length ? (
        <p className="mt-2 text-sm text-muted-foreground">Nothing yet. Offers, claims and trades will show up here.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {data.map((item) => {
            const Icon = ICON[item.kind];
            const body = (
              <span className="flex items-start gap-2.5 text-sm">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-secondary"><Icon className="size-3.5" /></span>
                <span className="min-w-0 flex-1">{item.text}</span>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{ago(item.at)}</span>
              </span>
            );
            return <li key={item.id}>{item.link ? <Link to={item.link as "/"} className="block rounded-md hover:bg-secondary/50">{body}</Link> : body}</li>;
          })}
        </ul>
      )}
    </Card>
  );
}

/** Open offers and unassigned upcoming games in this group, each with a quick action. */
export function GroupOpenItems({ groupId, games, holdings, offers }: {
  groupId: string;
  games: { id: string; starts_at: string; status: string; opponent_name: string }[];
  holdings: { team_game_id: string; holder_id: string | null }[];
  offers: { id: string; team_game_id: string; status: string }[];
}) {
  const now = Date.now();
  const byId = new Map(games.map((g) => [g.id, g]));
  const upcoming = (id: string) => { const g = byId.get(id); return g && g.status !== "cancelled" && new Date(g.starts_at).getTime() > now ? g : null; };
  const open = offers.filter((o) => o.status === "open" && upcoming(o.team_game_id));
  const unassigned = [...new Set(holdings.filter((h) => !h.holder_id).map((h) => h.team_game_id))].filter(upcoming);
  if (!open.length && !unassigned.length) return null;
  const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <Card className="mb-3 p-4">
      <p className="font-display text-lg font-bold">Open in this group</p>
      <ul className="mt-2 space-y-2 text-sm">
        {open.slice(0, 4).map((o) => { const g = byId.get(o.team_game_id)!; return (
          <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <span className="min-w-0 truncate"><Tag className="mr-1.5 inline size-3.5 text-accent" />vs {g.opponent_name} · {date(g.starts_at)}</span>
            <Link to="/offer/$offerId" params={{ offerId: o.id }} className="text-xs font-semibold text-primary">View</Link>
          </li>
        ); })}
        {unassigned.length > 0 && (
          <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <span className="min-w-0 truncate"><Ticket className="mr-1.5 inline size-3.5 text-muted-foreground" />{unassigned.length} unassigned game{unassigned.length > 1 ? "s" : ""}</span>
            <Link to="/g/$groupId/games" params={{ groupId }} className="text-xs font-semibold text-primary">See games</Link>
          </li>
        )}
      </ul>
    </Card>
  );
}
