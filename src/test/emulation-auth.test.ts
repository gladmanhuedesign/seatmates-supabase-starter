import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ header: undefined as string | undefined, exists: true, profileRead: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createMiddleware: () => ({ middleware: () => ({ server: (handler: unknown) => handler }) }),
}));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: () => mocks.header }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => {
    mocks.profileRead(); return { data: mocks.exists ? { id: mocks.header } : null };
  } }) }) }),
} }));

import { requireEmulationReadAuth, requireSupabaseAuth } from "@/lib/emulation-auth";

const actor = "11111111-1111-4111-8111-111111111111";
const target = "22222222-2222-4222-8222-222222222222";
type Invocation = { context: { userId: string; supabase: unknown }; next: ReturnType<typeof vi.fn> };
type Handler = (input: Invocation) => Promise<unknown>;
const read = requireEmulationReadAuth as unknown as Handler;
const mutate = requireSupabaseAuth as unknown as Handler;

function invocation(admin: boolean, roleError = false) {
  const eq = vi.fn().mockReturnThis();
  const chain = { select: vi.fn().mockReturnThis(), eq, maybeSingle: async () => ({ data: admin ? { role: "admin" } : null, error: roleError ? new Error("offline") : null }) };
  const next = vi.fn().mockResolvedValue("ok");
  return { input: { context: { userId: actor, supabase: { from: () => chain } }, next }, eq, next };
}

beforeEach(() => { mocks.header = target; mocks.exists = true; mocks.profileRead.mockClear(); });
describe("effective identity boundary", () => {
  it("authorizes using the bearer actor and forwards only the target identity", async () => {
    const { input, eq, next } = invocation(true);
    await read(input);
    expect(eq).toHaveBeenCalledWith("user_id", actor);
    expect(next).toHaveBeenCalledWith({ context: { userId: target, emulating: true } });
  });
  it("rejects a forged target header before privileged profile access", async () => {
    const { input, next } = invocation(false);
    await expect(read(input)).rejects.toThrow("Only platform admins");
    expect(mocks.profileRead).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
  it("fails closed when the admin role lookup fails", async () => {
    await expect(read(invocation(true, true).input)).rejects.toThrow("Only platform admins");
    expect(mocks.profileRead).not.toHaveBeenCalled();
  });
  it("lets a verified platform admin run mutations as the target", async () => {
    const { input, next } = invocation(true);
    await mutate(input);
    expect(next).toHaveBeenCalledWith({ context: { userId: target, emulating: true } });
  });
  it("rejects deleted targets without executing their read", async () => {
    mocks.exists = false;
    const { input, next } = invocation(true);
    await expect(read(input)).rejects.toThrow("no longer available");
    expect(next).not.toHaveBeenCalled();
  });
  it("preserves normal signed-in behavior when not emulating", async () => {
    mocks.header = undefined;
    const { input, next } = invocation(false);
    await mutate(input);
    expect(next).toHaveBeenCalledWith({ context: { userId: actor, emulating: false } });
    expect(mocks.profileRead).not.toHaveBeenCalled();
  });
});