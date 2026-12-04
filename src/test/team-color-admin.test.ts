import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), upsert: vi.fn(), from: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = { middleware: () => chain, inputValidator: () => chain, handler: (fn: unknown) => fn };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { saveAdminTeamColors } from "@/lib/team-color-admin.functions";
import type { TeamColorEdit } from "@/lib/team-color-editor";

const handler = saveAdminTeamColors as unknown as (args: { data: TeamColorEdit; context: { userId: string; supabase: { rpc: typeof mocks.rpc } } }) => Promise<unknown>;
const context = { userId: "member-test", supabase: { rpc: mocks.rpc } };

describe("team color admin permissions", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.from.mockReturnValue({ upsert: mocks.upsert }); mocks.upsert.mockResolvedValue({ error: null }); });
  it("refuses a signed-in non-admin before accessing privileged settings", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(handler({ context, data: { action: "restore", leagueId: 57, code: "DET" } })).rejects.toThrow("Only Rowbird admins");
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("fails closed when role verification fails", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: new Error("Role lookup failed") });
    await expect(handler({ context, data: { action: "restore", leagueId: 57, code: "DET" } })).rejects.toThrow("Only Rowbird admins");
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("lets verified site admins save a global league/code pair", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    await handler({ context, data: { action: "save", leagueId: 57, code: "DET", primary: "#123456", secondary: "#ABCDEF" } });
    expect(mocks.rpc).toHaveBeenCalledWith("has_role", { _user_id: "member-test", _role: "admin" });
    expect(mocks.upsert).toHaveBeenCalledWith({ league_id: 57, code: "DET", primary_color: "#123456", secondary_color: "#ABCDEF", customized: true }, { onConflict: "league_id,code" });
  });
});