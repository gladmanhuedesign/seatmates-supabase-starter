import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

import { SPORTS, sportForLeague, type Sport } from "./rules";

// API-Sports: one host per sport (baseball, basketball, hockey).

type ApiTeam = { id: number; name: string; logo?: string | null };
type ApiGame = {
  id: number;
  date: string;
  timestamp?: number;
  status?: { short?: string; long?: string };
  teams: { home: ApiTeam; away: ApiTeam };
};

async function api<T>(sport: Sport, path: string): Promise<T[]> {
  const key = process.env["APISPORTS_KEY"];
  if (!key) throw new Error("SCHEDULE_NOT_CONFIGURED");
  const res = await fetch(`https://v1.${SPORTS[sport].host}.api-sports.io${path}`, { headers: { "x-apisports-key": key } });
  if (!res.ok) {
    console.error(`[schedule] API-Sports failed [${res.status}]: ${await res.text()}`);
    throw new Error("SCHEDULE_UNAVAILABLE");
  }
  const body = (await res.json()) as { response?: T[]; errors?: unknown };
  if (body.errors && !Array.isArray(body.errors) && Object.keys(body.errors).length > 0) {
    console.error("[schedule] API-Sports errors", body.errors);
    if ("plan" in (body.errors as object)) throw new Error("SCHEDULE_PLAN");
    throw new Error("SCHEDULE_UNAVAILABLE");
  }
  return body.response ?? [];
}

export async function syncTeams(sport: Sport, season: string) {
  const league = SPORTS[sport].league;
  const teams = await api<ApiTeam>(sport, `/teams?league=${league}&season=${season}`);
  const rows = teams
    .filter((t) => !/league|all.?stars?|conference|team (usa|world)|eastern|western/i.test(t.name))
    .map((t) => ({ external_id: t.id, league_id: league, season, name: t.name, logo: t.logo ?? null }));
  if (rows.length) {
    const { error } = await db.from("teams").upsert(rows, { onConflict: "external_id,league_id,season" });
    if (error) throw error;
  }
  return rows.length;
}

function gameStatus(short: string | undefined): string {
  if (!short) return "scheduled";
  if (short === "POST") return "postponed";
  if (short === "CANC") return "cancelled";
  if (short === "FT" || short === "AOT" || short === "AP") return "final";
  return "scheduled";
}

/** Loads (or reloads) a team's home games. Moved games keep their holders and get a "moved" marker. */
export async function syncTeamGames(teamId: string) {
  const { data: team, error } = await db.from("teams").select("*").eq("id", teamId).single();
  if (error || !team) throw new Error("Team not found");
  const games = await api<ApiGame>(sportForLeague(team.league_id), `/games?league=${team.league_id}&season=${team.season}&team=${team.external_id}`);
  const home = games.filter((g) => g.teams.home.id === team.external_id);

  const { data: existing } = await db
    .from("team_games")
    .select("id, external_id, starts_at")
    .eq("team_id", teamId);
  const byExt = new Map((existing ?? []).map((g) => [g.external_id, g]));
  const now = new Date().toISOString();

  const rows = home.map((g) => {
    const startsAt = new Date(g.timestamp ? g.timestamp * 1000 : g.date).toISOString();
    const prev = byExt.get(g.id);
    const moved = prev && new Date(prev.starts_at).getTime() !== new Date(startsAt).getTime();
    return {
      external_id: g.id,
      team_id: teamId,
      starts_at: startsAt,
      opponent_name: g.teams.away.name,
      opponent_logo: g.teams.away.logo ?? null,
      status: gameStatus(g.status?.short),
      ...(moved ? { previous_starts_at: prev.starts_at, moved_at: now } : {}),
    };
  });
  // Moved and unmoved rows have different columns; upsert separately.
  const movedRows = rows.filter((r) => "moved_at" in r);
  const plainRows = rows.filter((r) => !("moved_at" in r));
  for (const batch of [movedRows, plainRows]) {
    if (!batch.length) continue;
    const { error: upErr } = await db.from("team_games").upsert(batch, { onConflict: "external_id" });
    if (upErr) throw upErr;
  }
  await db.from("teams").update({ games_synced_at: now }).eq("id", teamId);
  return { total: rows.length, moved: movedRows.length };
}

/** Resyncs when the last sync is older than a day. Never throws: a schedule outage shouldn't break pages. */
export async function ensureFreshSchedule(teamId: string | null) {
  if (!teamId) return;
  const { data: team } = await db.from("teams").select("games_synced_at").eq("id", teamId).single();
  const last = team?.games_synced_at ? new Date(team.games_synced_at).getTime() : 0;
  if (Date.now() - last < 24 * 60 * 60 * 1000) return;
  try {
    await syncTeamGames(teamId);
  } catch (e) {
    console.error("[schedule] resync failed", e);
  }
}
