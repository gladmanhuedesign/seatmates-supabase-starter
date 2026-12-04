import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, X } from "lucide-react";
import { GameDetailSheet } from "@/components/game-detail-sheet";
import { groupQuery } from "@/lib/queries";
import { canEditPreferences } from "@/lib/rules";
import { colorsFromRow } from "@/lib/team-colors";
import { groupGameStatus } from "@/components/game-status-pill";

/** Opens a group's game panel over any page, loading (or reusing) that group's data. */
export function GroupGameSheet({ groupId, gameId, onClose }: { groupId: string; gameId: string; onClose: () => void }) {
  const { data, isError } = useQuery(groupQuery(groupId));
  const memberById = useMemo(() => new Map((data?.members ?? []).map((m) => [m.userId, m])), [data?.members]);
  if (!data) return <GameSheetLoading onClose={onClose} failed={isError} />;
  const game = data.games.find((g) => g.id === gameId);
  if (!game) return <GameSheetLoading onClose={onClose} failed />;
  const hasAssignments = data.holdings.some((h) => h.holder_id);
  return (
    <GameDetailSheet
      key={game.id}
      groupId={groupId}
      groupName={data.group.name}
      game={game}
      home={{ name: data.group.team?.name ?? "", leagueId: data.group.team?.league_id ?? null, colors: colorsFromRow(data.group.team) }}
      awayColors={data.opponentColors[game.opponent_name] ?? null}
      seats={data.holdings.filter((h) => h.team_game_id === game.id)}
      pkgSeats={data.pkg.seats}
      pkg={data.pkg}
      members={data.members}
      memberById={memberById}
      me={data.me}
      offers={data.offers.filter((o) => o.team_game_id === game.id)}
      reservedSeats={data.reservations.filter((r) => r.team_game_id === game.id).map((r) => r.seat)}
      preference={data.myPrefs[game.id]}
      memberPrefs={data.memberPrefs}
      canEditPreference={data.isMember && canEditPreferences(data.group.assignStartedAt, hasAssignments)}
      status={groupGameStatus(data, game.id)}
      posts={data.posts.filter((p) => p.gameId === game.id)}
      onClose={onClose}
    />
  );
}

/** Blurred backdrop with a spinner while the game's details load; the game panel slides in once ready. */
function GameSheetLoading({ onClose, failed }: { onClose: () => void; failed: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex animate-in fade-in-0 flex-col items-center justify-center gap-3 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      role="status"
      aria-live="polite"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="absolute right-3 top-3 grid size-9 cursor-pointer place-items-center rounded-full bg-black/50 text-chalk backdrop-blur-sm transition hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-5" />
      </button>
      {failed ? (
        <p className="rounded-lg bg-card px-4 py-3 text-sm text-muted-foreground">We couldn't load this game. Tap to close.</p>
      ) : (
        <>
          <Loader2 className="size-10 animate-spin text-primary" aria-hidden />
          <span className="text-sm font-medium text-chalk/80">Loading game…</span>
        </>
      )}
    </div>
  );
}
