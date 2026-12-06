import { z } from "zod";

/** Select value that opens the "type your own team" fields instead of a known team. */
export const OTHER_TEAM = "__other__";

/**
 * One waitlist entry: either a team from the list, or a team name and league
 * typed by the person joining. Enforced here so the same rule holds in the
 * form and on the server.
 */
export const waitlistEntrySchema = z
  .object({
    first_name: z.string().trim().min(1, "Add your first name").max(40),
    last_name: z.string().trim().min(1, "Add your last name").max(40),
    email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
    team_id: z.string().uuid("Pick your team").nullish(),
    custom_team: z.string().trim().max(60).nullish(),
    custom_league: z.string().trim().max(24).nullish(),
    group_size: z.number().int().min(1, "Group size should be between 1 and 50").max(50, "Group size should be between 1 and 50"),
    source: z.string().trim().regex(/^guide:[a-z0-9-]+$/).max(100).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.team_id) return;
    if (!value.custom_team) ctx.addIssue({ code: "custom", message: "Type your team name", path: ["custom_team"] });
    if (!value.custom_league) ctx.addIssue({ code: "custom", message: "Type your league", path: ["custom_league"] });
  });

export type WaitlistEntry = z.infer<typeof waitlistEntrySchema>;
export type WaitlistTeam = { id: string; name: string; league: string };

/**
 * One A–Z list ordered by city. Every saved team name starts with its city
 * ("Boston Bruins", "New York Yankees"), so ordering by name groups each
 * city's clubs together.
 */
export function sortTeamsByCity<T extends { name: string }>(teams: readonly T[]): T[] {
  return [...teams].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}

/** Fast, local matching against the already-loaded A–Z team list. */
export function filterWaitlistTeams(teams: readonly WaitlistTeam[], search: string): WaitlistTeam[] {
  const query = search.trim().toLocaleLowerCase("en");
  if (!query) return [...teams];
  return teams.filter((team) => `${team.name} ${team.league}`.toLocaleLowerCase("en").includes(query));
}

/**
 * The "tell us what you're looking for" escape hatch appears as soon as
 * something is typed — even when the search returns matches, because the
 * team someone wants (say Detroit City FC) may not be in the list.
 */
export function shouldOfferOtherTeam(search: string): boolean {
  return search.trim().length > 0;
}
