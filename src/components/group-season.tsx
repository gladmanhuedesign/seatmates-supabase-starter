import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Tag, Ticket, UserPlus } from "lucide-react";
import { Card } from "@/components/app-shell";
import { MemberAvatar } from "@/components/member-avatar";
import { groupActivityQuery } from "@/lib/queries";
import { memberBg } from "@/lib/format";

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
  const totalWeight = members.reduce((n, m) => n + m.shareWeight, 0) || 1;
  const rows = members.filter((m) => m.shareWeight > 0).map((m) => {
    const held = new Set(holdings.filter((h) => h.holder_id === m.userId).map((h) => h.team_game_id));
    const used = [...held].filter((id) => past.has(id)).length;
    return { m, held: held.size, used, share: Math.round((live.length * m.shareWeight) / totalWeight) };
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
      <ul className="mt-4 space-y-3">
        {rows.map(({ m, held, used, share }) => (
          <li key={m.userId}>
            <div className="flex items-center gap-2 text-sm">
              <MemberAvatar name={m.name} avatar={m.avatar} color={m.color} size={22} />
              <span className="min-w-0 flex-1 truncate font-semibold">{m.userId === me ? "You" : m.name}</span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">{used} of {held} used{held !== share ? ` · share ${share}` : ""}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
              <div className={`h-full rounded-full ${memberBg(m.color)}`} style={{ width: `${held ? (used / held) * 100 : 0}%` }} />
            </div>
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
