import { STATE_LABEL, gameActionState, type GameActionKind, type LookingFor } from "@/lib/game-status";

type GroupLike = {
  me: string;
  offers: { team_game_id: string; holder_id: string; status?: string; friendOutcome?: string | null }[];
  posts: { id: string; gameId: string; userId: string; note: string; lookingFor: LookingFor | null }[];
  swaps: { gameId: string; holderId: string; tradeId: string | null; withUserId: string | null }[];
  holdings: { team_game_id: string; holder_id: string | null }[];
  members: { userId: string; name: string }[];
};

export type GameStatus = { kind: GameActionKind; holderId: string; withName: string | null; mine: boolean; friendName?: string | null };

/** What a game is doing, for its card, panel and calendar day. Your own seats come first. */
export function groupGameStatus(data: GroupLike, gameId: string): GameStatus | null {
  const holders = [...new Set(data.holdings.filter((h) => h.team_game_id === gameId && h.holder_id).map((h) => h.holder_id as string))];
  holders.sort((a, b) => (a === data.me ? -1 : b === data.me ? 1 : 0));
  for (const holderId of holders) {
    const given = data.offers.find((o) => o.team_game_id === gameId && o.holder_id === holderId && o.friendOutcome);
    if (given) return { kind: "offer", holderId, withName: null, mine: holderId === data.me, friendName: given.friendOutcome ?? null };
    const kind = gameActionState({ gameId, holderId, offers: data.offers, posts: data.posts, swaps: data.swaps });
    if (!kind) continue;
    const swap = kind === "swap" ? data.swaps.find((s) => s.gameId === gameId && s.holderId === holderId && s.withUserId) : undefined;
    const withName = swap?.withUserId ? (swap.withUserId === data.me ? "you" : data.members.find((m) => m.userId === swap.withUserId)?.name ?? "a member") : null;
    return { kind, holderId, withName, mine: holderId === data.me };
  }
  return null;
}

const TONE: Record<GameActionKind, string> = {
  offer: "bg-accent text-accent-foreground",
  post: "bg-primary text-primary-foreground",
  swap: "bg-secondary text-foreground ring-1 ring-border",
};

export function GameStatusPill({ status, compact = false }: { status: GameStatus | null; compact?: boolean }) {
  if (!status) return null;
  const text = status.friendName ? `Given to ${status.friendName} (friend)` : status.kind === "swap" && status.withName && !compact ? `${STATE_LABEL.swap} · ${status.withName}` : STATE_LABEL[status.kind];
  return (
    <span className={`inline-flex max-w-full shrink-0 items-center self-center whitespace-nowrap rounded-full font-semibold uppercase leading-none tracking-wide ${compact ? "h-4 px-1.5 text-[8px]" : "h-6 px-2.5 text-[10px]"} ${TONE[status.kind]}`}>
      {text}
    </span>
  );
}
