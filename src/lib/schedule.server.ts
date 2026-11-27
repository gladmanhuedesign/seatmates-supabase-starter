import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

import { SPORTS, sportForLeague, type Sport } from "./rules";
import { colorsFor } from "./team-colors";

// Free league feeds, no key: MLB Stats API, NHL web API, and ESPN for NBA
// (cdn.nba.com refuses server requests). One request per team schedule.

type TeamRow = { external_id: number; code: string; name: string; logo: string | null };
type GameRow = { id: number; startsAt: string; awayName: string; awayLogo: string | null; status: string };

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { accept: "application/json", "user-agent": "Rowbird/1.0" } });
  if (!res.ok) {
    console.error(`[schedule] ${url} failed [${res.status}]`);
    throw new Error("SCHEDULE_UNAVAILABLE");
  }
  return (await res.json()) as T;
}

const nhlSeason = (season: string) => `${season}${Number(season) + 1}`;

export async function fetchTeams(sport: Sport, season: string): Promise<TeamRow[]> {
  if (sport === "mlb") {
    const d = await getJson<{ teams: { id: number; name: string; abbreviation: string }[] }>(`https://statsapi.mlb.com/api/v1/teams?sportId=1&season=${season}`);
    return d.teams.map((t) => ({ external_id: t.id, code: t.abbreviation, name: t.name, logo: `https://www.mlbstatic.com/team-logos/${t.id}.svg` }));
  }
  if (sport === "nhl") {
    const [st, all] = await Promise.all([
      getJson<{ standings: { teamAbbrev: { default: string }; teamName: { default: string }; teamLogo: string }[] }>("https://api-web.nhle.com/v1/standings/now"),
      getJson<{ data: { id: number; triCode: string }[] }>("https://api.nhle.com/stats/rest/en/team"),
    ]);
    const ids = new Map(all.data.map((t) => [t.triCode, t.id]));
    return st.standings
      .filter((t) => ids.has(t.teamAbbrev.default))
      .map((t) => ({ external_id: ids.get(t.teamAbbrev.default)!, code: t.teamAbbrev.default, name: t.teamName.default, logo: t.teamLogo }));
  }
  const d = await getJson<{ sports: { leagues: { teams: { team: { id: string; displayName: string; abbreviation: string; logos?: { href: string }[] } }[] }[] }[] }>(
    "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams",
  );
  return d.sports[0]!.leagues[0]!.teams.map(({ team: t }) => ({ external_id: Number(t.id), code: t.abbreviation, name: t.displayName, logo: t.logos?.[0]?.href ?? null }));
}

/** A team's games on one side. `awayName`/`awayLogo` always describe the opponent. */
export async function fetchHomeGames(sport: Sport, season: string, team: { external_id: number; code: string | null }, side: "home" | "away" = "home"): Promise<GameRow[]> {
  if (sport === "mlb") {
    type T = { team: { id: number; name: string } };
    const d = await getJson<{ dates: { games: { gamePk: number; gameDate: string; status: { codedGameState: string; detailedState: string }; teams: { home: T; away: T } }[] }[] }>(
      `https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=${team.external_id}&season=${season}&gameType=R`,
    );
    return d.dates.flatMap((x) => x.games)
      .filter((g) => (side === "home" ? g.teams.home : g.teams.away).team.id === team.external_id)
      .map((g) => ({
        id: g.gamePk, startsAt: g.gameDate, awayName: (side === "home" ? g.teams.away : g.teams.home).team.name,
        awayLogo: `https://www.mlbstatic.com/team-logos/${(side === "home" ? g.teams.away : g.teams.home).team.id}.svg`,
        status: /postponed/i.test(g.status.detailedState) ? "postponed" : /cancel/i.test(g.status.detailedState) ? "cancelled" : g.status.codedGameState === "F" ? "final" : "scheduled",
      }));
  }
  if (sport === "nhl") {
    type T = { id: number; placeName?: { default: string }; commonName?: { default: string }; logo?: string };
    const d = await getJson<{ games: { id: number; gameType: number; startTimeUTC: string; gameState: string; gameScheduleState: string; homeTeam: T; awayTeam: T }[] }>(
      `https://api-web.nhle.com/v1/club-schedule-season/${team.code}/${nhlSeason(season)}`,
    );
    return d.games
      .filter((g) => g.gameType === 2 && (side === "home" ? g.homeTeam : g.awayTeam).id === team.external_id)
      .map((g) => {
        const o = side === "home" ? g.awayTeam : g.homeTeam;
        return {
        id: g.id, startsAt: g.startTimeUTC,
        awayName: `${o.placeName?.default ?? ""} ${o.commonName?.default ?? ""}`.trim(),
        awayLogo: o.logo ?? null,
        status: g.gameScheduleState === "PPD" ? "postponed" : g.gameScheduleState === "CNCL" ? "cancelled" : ["OFF", "FINAL"].includes(g.gameState) ? "final" : "scheduled",
        };
      });
  }
  type C = { homeAway: string; team: { id: string; displayName: string; logos?: { href: string }[] } };
  const espnYear = Number(season.split("-")[1]);
  const d = await getJson<{ events: { id: string; date: string; competitions: { status?: { type: { name: string } }; competitors: C[] }[] }[] }>(
    `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${team.external_id}/schedule?season=${espnYear}`,
  );
  return d.events.flatMap((e) => {
    const c = e.competitions[0];
    const home = c?.competitors.find((x) => x.homeAway === "home");
    const away = c?.competitors.find((x) => x.homeAway === "away");
    if (!c || !home || !away || Number((side === "home" ? home : away).team.id) !== team.external_id) return [];
    const opp = side === "home" ? away : home;
    const st = c.status?.type.name ?? "";
    return [{
      id: Number(e.id), startsAt: e.date, awayName: opp.team.displayName, awayLogo: opp.team.logos?.[0]?.href ?? null,
      status: st === "STATUS_POSTPONED" ? "postponed" : st === "STATUS_CANCELED" ? "cancelled" : st === "STATUS_FINAL" ? "final" : "scheduled",
    }];
  });
}

export type AwayGame = { startsAt: string; homeName: string; status: string };
const awayCache = new Map<string, { at: number; games: AwayGame[] }>();

/** A team's road games, for calendar context only. Never stored; cached in memory for 6h, empty on feed failure. */
export async function awayGamesForTeam(teamId: string): Promise<AwayGame[]> {
  const hit = awayCache.get(teamId);
  if (hit && Date.now() - hit.at < 6 * 3600 * 1000) return hit.games;
  const { data: t } = await db.from("teams").select("external_id, code, league_id, season").eq("id", teamId).single();
  if (!t) return [];
  try {
    const rows = await fetchHomeGames(sportForLeague(t.league_id), t.season, t, "away");
    const games = rows.map((g) => ({ startsAt: g.startsAt, homeName: g.awayName, status: g.status })).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    awayCache.set(teamId, { at: Date.now(), games });
    return games;
  } catch {
    return [];
  }
}

export async function syncTeams(sport: Sport, season: string) {
  const league = SPORTS[sport].league;
  const rows = (await fetchTeams(sport, season)).map((t) => {
    const c = colorsFor(league, t.code);
    return { ...t, league_id: league, season, primary_color: c?.primary ?? null, secondary_color: c?.secondary ?? null };
  });
  if (rows.length) {
    const { error } = await db.from("teams").upsert(rows, { onConflict: "external_id,league_id,season" });
    if (error) throw error;
  }
  return rows.length;
}

/** Loads (or reloads) a team's home games. Moved games keep their holders and get a "moved" marker. */
export async function syncTeamGames(teamId: string) {
  const { data: team, error } = await db.from("teams").select("*").eq("id", teamId).single();
  if (error || !team) throw new Error("Team not found");
  const home = await fetchHomeGames(sportForLeague(team.league_id), team.season, team);

  const { data: existing } = await db
    .from("team_games")
    .select("id, external_id, starts_at")
    .eq("team_id", teamId);
  const byExt = new Map((existing ?? []).map((g) => [g.external_id, g]));
  const now = new Date().toISOString();

  const rows = home.map((g) => {
    const startsAt = new Date(g.startsAt).toISOString();
    const prev = byExt.get(g.id);
    const moved = prev && new Date(prev.starts_at).getTime() !== new Date(startsAt).getTime();
    return {
      external_id: g.id,
      team_id: teamId,
      starts_at: startsAt,
      opponent_name: g.awayName,
      opponent_logo: g.awayLogo,
      status: g.status,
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
  if (movedRows.length) {
    try {
      const { notify, groupMembers } = await import("./notifications.server");
      const { data: groups } = await db.from("groups").select("id").eq("team_id", teamId);
      for (const g of groups ?? []) {
        const members = await groupMembers(g.id);
        for (const r of movedRows) {
          await notify(members, { groupId: g.id, kind: "group", title: `Game moved: vs ${r.opponent_name}`, body: `Now ${new Date(r.starts_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.`, link: `/g/${g.id}` });
        }
      }
    } catch (e) {
      console.error("[schedule] move notifications failed", e);
    }
  }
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
