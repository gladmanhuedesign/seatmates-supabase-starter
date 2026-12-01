import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { GameDetailSheet } from "@/components/game-detail-sheet";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { groupQuery } from "@/lib/queries";
import { canEditPreferences } from "@/lib/rules";
import { colorsFromRow } from "@/lib/team-colors";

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
      members={data.members}
      memberById={memberById}
      me={data.me}
      offers={data.offers.filter((o) => o.team_game_id === game.id)}
      reservedSeats={data.reservations.filter((r) => r.team_game_id === game.id).map((r) => r.seat)}
      preference={data.myPrefs[game.id]}
      memberPrefs={data.memberPrefs}
      canEditPreference={data.isMember && canEditPreferences(data.group.assignStartedAt, hasAssignments)}
      onClose={onClose}
    />
  );
}

/** Shown in the game panel's place while the game's details load. */
function GameSheetLoading({ onClose, failed }: { onClose: () => void; failed: boolean }) {
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" overlayClassName="bg-black/60 backdrop-blur-sm" className="mx-auto flex h-[88vh] min-h-[75vh] max-w-3xl flex-col items-center justify-center gap-4 rounded-t-2xl">
        <SheetTitle className="sr-only">Game details</SheetTitle>
        {failed ? (
          <SheetDescription className="text-sm text-muted-foreground">We couldn't load this game. Close and try again.</SheetDescription>
        ) : (
          <>
            <Loader2 className="size-10 animate-spin text-primary" aria-hidden />
            <SheetDescription className="text-sm text-muted-foreground" role="status">Loading game…</SheetDescription>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
