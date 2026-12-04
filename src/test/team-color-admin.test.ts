import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ role: vi.fn(), roleFrom: vi.fn(), eq: vi.fn(), upsert: vi.fn(), from: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = { middleware: () => chain, inputValidator: () => chain, handler: (fn: unknown) => fn };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { listAdminTeamColors, saveAdminTeamColors } from "@/lib/team-color-admin.functions";
import type { TeamColorEdit } from "@/lib/team-color-editor";

const handler = saveAdminTeamColors as unknown as (args: { data: TeamColorEdit; context: { userId: string; supabase: { from: typeof mocks.roleFrom } } }) => Promise<unknown>;
const context = { userId: "member-test", supabase: { from: mocks.roleFrom } };
const listHandler = listAdminTeamColors as unknown as (args: { context: typeof context }) => Promise<unknown>;

describe("team color admin permissions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const roles = { select: () => roles, eq: mocks.eq, maybeSingle: mocks.role };
    mocks.eq.mockReturnValue(roles);
    mocks.roleFrom.mockReturnValue(roles);
    mocks.from.mockReturnValue({ upsert: mocks.upsert }); mocks.upsert.mockResolvedValue({ error: null });
  });
  it("refuses a signed-in non-admin before accessing privileged settings", async () => {
    mocks.role.mockResolvedValue({ data: null, error: null });
    await expect(handler({ context, data: { action: "restore", leagueId: 57, code: "DET" } })).rejects.toThrow("Only Rowbird admins");
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("fails closed when role verification fails", async () => {
    mocks.role.mockResolvedValue({ data: { role: "admin" }, error: new Error("Role lookup failed") });
    await expect(handler({ context, data: { action: "restore", leagueId: 57, code: "DET" } })).rejects.toThrow("Only Rowbird admins");
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("refuses team-color reads for a member without the site-admin role", async () => {
    mocks.role.mockResolvedValue({ data: null, error: null });
    await expect(listHandler({ context })).rejects.toThrow("Only Rowbird admins");
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("does not allow another role to save team colors", async () => {
    mocks.role.mockResolvedValue({ data: { role: "moderator" }, error: null });
    await expect(handler({ context, data: { action: "restore", leagueId: 57, code: "DET" } })).rejects.toThrow("Only Rowbird admins");
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("lets verified site admins save a global league/code pair", async () => {
    mocks.role.mockResolvedValue({ data: { role: "admin" }, error: null });
    await handler({ context, data: { action: "save", leagueId: 57, code: "DET", primary: "#123456", secondary: "#ABCDEF" } });
    expect(mocks.roleFrom).toHaveBeenCalledWith("user_roles");
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "member-test");
    expect(mocks.eq).toHaveBeenCalledWith("role", "admin");
    expect(mocks.upsert).toHaveBeenCalledWith({ league_id: 57, code: "DET", primary_color: "#123456", secondary_color: "#ABCDEF", customized: true, pill_border_color: null, pill_background_color: null, pill_text_color: null }, { onConflict: "league_id,code" });
  });
  it("persists each optional pill override for a verified admin", async () => {
    mocks.role.mockResolvedValue({ data: { role: "admin" }, error: null });
    await handler({ context, data: { action: "save", leagueId: 57, code: "DET", primary: "#CE2028", secondary: "#000000", pillBorder: "#FFFFFF", pillBackground: null, pillText: "#ABCDEF" } });
    expect(mocks.upsert).toHaveBeenCalledWith({ league_id: 57, code: "DET", primary_color: "#CE2028", secondary_color: "#000000", customized: true, pill_border_color: "#FFFFFF", pill_background_color: null, pill_text_color: "#ABCDEF" }, { onConflict: "league_id,code" });
  });
});