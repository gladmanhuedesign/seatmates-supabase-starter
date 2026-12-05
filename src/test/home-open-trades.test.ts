import { beforeEach, describe, expect, it, vi } from "vitest";

const ME = "11111111-1111-4111-8111-111111111111";
const MIKE = "22222222-2222-4222-8222-222222222222";
const TONY = "33333333-3333-4333-8333-333333333333";
const GROUP = "44444444-4444-4444-8444-444444444444";
const INCOMING = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OUTGOING = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SETTLED = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

type Row = Record<string, unknown>;
interface Q {
  select: (cols?: string) => Q;
  eq: (c: string, v: unknown) => Q;
  neq: (c: string, v: unknown) => Q;
  gt: (c: string, v: string) => Q;
  gte: (c: string, v: string) => Q;
  in: (c: string, vs: unknown[]) => Q;
  or: (s: string) => Q;
  not: (c: string, op: string, v: string) => Q;
  contains: (c: string, v: unknown) => Q;
  order: (c: string, o?: unknown) => Q;
  limit: (n: number) => Q;
  single: () => Promise<{ data: Row | null; error: null }>;
  maybeSingle: () => Promise<{ data: Row | null; error: null }>;
  then: (res: (v: { data: Row[]; error: null }) => unknown) => void;
}

const h = vi.hoisted(() => {
  const store = new Map<string, Record<string, unknown>[]>();
  const builder = (table: string): Q => {
    const filters: ((r: Record<string, unknown>) => boolean)[] = [];
    const run = (): { data: Row[]; error: null } => ({ data: (store.get(table) ?? []).filter((r) => filters.every((f) => f(r))), error: null });
    const one = async (): Promise<{ data: Row | null; error: null }> => ({ data: run().data[0] ?? null, error: null });
    const q: Q = {
      select: () => q,
      eq: (c, v) => { filters.push((r) => r[c] === v); return q; },
      neq: (c, v) => { filters.push((r) => r[c] !== v); return q; },
      gt: (c, v) => { filters.push((r) => String(r[c]) > v); return q; },
      gte: (c, v) => { filters.push((r) => String(r[c]) >= v); return q; },
      in: (c, vs) => { filters.push((r) => vs.includes(r[c])); return q; },
      or: (s) => {
        const parts = s.split(",").map((p) => p.split("."));
        filters.push((r) => parts.some((part) => String(r[part[0] ?? ""] ?? "") === (part[2] ?? "")));
        return q;
      },
      not: () => q,
      contains: () => q,
      order: () => q,
      limit: () => q,
      single: one,
      maybeSingle: one,
      then: (res) => { res(run()); },
    };
    return q;
  };
  return {
    store,
    from: (t: string) => builder(t),
    rpc: vi.fn(async () => ({ data: null, error: null })),
    auth: { admin: { getUserById: async () => ({ data: { user: null } }) } },
  };
});

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain: { middleware: (m: unknown) => unknown; inputValidator: (v: unknown) => unknown; handler: (fn: unknown) => unknown } = {
      middleware: () => chain,
      inputValidator: () => chain,
      handler: (fn) => fn,
    };
    return chain;
  },
}));
vi.mock("@/lib/emulation-auth", () => ({ requireSupabaseAuth: {}, requireEmulationReadAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: h }));
vi.mock("@/lib/access.server", () => ({
  MEMBER_ROLES: ["owner", "admin", "member"],
  requireRole: async () => ({}),
  tickGroupOffers: async () => {},
  profileNames: async (ids: string[]) =>
    new Map(ids.map((id) => [id, { name: id === MIKE ? "Mike Kowalski" : id === TONY ? "Tony Russo" : "New member", avatar: null }])),
}));
vi.mock("@/lib/schedule.server", () => ({
  awayGamesForTeam: async () => [],
  ensureFreshSchedule: async () => {},
  syncTeamGames: async () => {},
  syncTeams: async () => {},
}));
vi.mock("@/lib/notifications.server", () => ({ groupMembers: async () => [], notify: async () => {} }));
vi.mock("@/lib/origin.server", () => ({ requestOrigin: () => "https://rowbird.app" }));

import { getHome } from "@/lib/groups.functions";

type TradeGame = { opponent: string; startsAt: string };
type TradeTask = { id: string; groupId: string; incoming: boolean; other: string; createdAt: string; cashCents: number; giving: TradeGame[]; receiving: TradeGame[] };
const handler = getHome as unknown as (a: { context: { userId: string } }) => Promise<{ tradeTasks: TradeTask[] }>;

const group = (name: string) => ({
  id: GROUP, name, season: "2026-27", assign_method: "manual", draft_scheduled_at: null, draft_start_error: null,
  teams: { name: "Detroit Red Wings", logo: null, code: "DET", league_id: 12, primary_color: "#CE2028", secondary_color: "#000000", pill_border_color: null, pill_background_color: null, pill_text_color: null },
  packages: { section: "101", row_label: "A" },
});

const tradeGames: Record<string, { holder_id: string; team_games: { opponent_name: string; starts_at: string } }[]> = {
  [INCOMING]: [
    { holder_id: MIKE, team_games: { opponent_name: "Florida Panthers", starts_at: "2026-12-11T00:00:00Z" } },
    { holder_id: ME, team_games: { opponent_name: "New York Rangers", starts_at: "2026-12-05T00:00:00Z" } },
  ],
  [OUTGOING]: [
    { holder_id: ME, team_games: { opponent_name: "Boston Bruins", starts_at: "2026-12-08T00:00:00Z" } },
    { holder_id: TONY, team_games: { opponent_name: "Tampa Bay Lightning", starts_at: "2026-12-15T00:00:00Z" } },
  ],
};

const trade = (id: string, proposer: string, recipient: string, status: string) => ({
  id, group_id: GROUP, proposer_id: proposer, recipient_id: recipient, status,
  created_at: "2026-12-01T12:00:00Z", cash_cents: id === INCOMING ? 2000 : 0,
  trade_items: tradeGames[id] ?? [], groups: { name: "Hockeytown Crew" },
});

beforeEach(() => {
  vi.clearAllMocks();
  h.store.clear();
  h.store.set("group_roles", [
    { group_id: GROUP, role: "owner", user_id: ME, groups: group("Hockeytown Crew") },
    { group_id: GROUP, role: "member", user_id: ME, groups: group("Hockeytown Crew") },
  ]);
  h.store.set("profiles", [
    { id: ME, display_name: "Dan Corcoran", avatar_url: null, avatar_path: null },
    { id: MIKE, display_name: "Mike Kowalski", avatar_url: null, avatar_path: null },
    { id: TONY, display_name: "Tony Russo", avatar_url: null, avatar_path: null },
  ]);
  h.store.set("trades", [
    trade(INCOMING, MIKE, ME, "pending"),
    trade(OUTGOING, ME, TONY, "pending"),
    trade(SETTLED, MIKE, ME, "accepted"),
  ]);
});

describe("the home screen's open trades", () => {
  it("lists trades I sent as well as trades waiting on me", async () => {
    const { tradeTasks } = await handler({ context: { userId: ME } });
    const incoming = tradeTasks.filter((t) => t.incoming);
    const outgoing = tradeTasks.filter((t) => !t.incoming);
    expect(incoming.map((t) => t.id)).toEqual([INCOMING]);
    expect(outgoing.map((t) => t.id)).toEqual([OUTGOING]);
    expect(incoming[0]?.other).toBe("Mike Kowalski");
    expect(outgoing[0]?.other).toBe("Tony Russo");
  });

  it("describes the games each person gives and receives", async () => {
    const { tradeTasks } = await handler({ context: { userId: ME } });
    const incoming = tradeTasks.find((t) => t.id === INCOMING);
    const outgoing = tradeTasks.find((t) => t.id === OUTGOING);
    expect(incoming?.giving).toEqual([{ opponent: "New York Rangers", startsAt: "2026-12-05T00:00:00Z" }]);
    expect(incoming?.receiving).toEqual([{ opponent: "Florida Panthers", startsAt: "2026-12-11T00:00:00Z" }]);
    expect(incoming?.cashCents).toBe(2000);
    expect(outgoing?.giving).toEqual([{ opponent: "Boston Bruins", startsAt: "2026-12-08T00:00:00Z" }]);
    expect(outgoing?.receiving).toEqual([{ opponent: "Tampa Bay Lightning", startsAt: "2026-12-15T00:00:00Z" }]);
  });

  it("drops trades that already have an answer", async () => {
    const { tradeTasks } = await handler({ context: { userId: ME } });
    expect(tradeTasks.map((t) => t.id)).not.toContain(SETTLED);
    expect(tradeTasks).toHaveLength(2);
  });

  it("leaves the list empty when nobody has a trade open with me", async () => {
    h.store.set("trades", [trade(SETTLED, MIKE, ME, "declined")]);
    const { tradeTasks } = await handler({ context: { userId: ME } });
    expect(tradeTasks).toEqual([]);
  });
});
