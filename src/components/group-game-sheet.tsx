import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { GameDetailSheet } from "@/components/game-detail-sheet";
import { groupQuery } from "@/lib/queries";
import { canEditPreferences } from "@/lib/rules";
import { colorsFromRow } from "@/lib/team-colors";

/** Opens a group's game panel over any page, loading (or reusing) that group's data. */
export function GroupGameSheet({ groupId, gameId, onClose }: { groupId: string; gameId: string; onClose: () => void }) {
  const { data } = useQuery(groupQuery(groupId));
  const memberById = useMemo(() => new Map((data?.members ?? []).map((m) => [m.userId, m])), [data?.members]);
  if (!data) return null;
  const game = data.games.find((g) => g.id === gameId);
  if (!game) return null;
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
