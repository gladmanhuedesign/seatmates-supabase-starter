import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { inputValidator: () => chain, middleware: () => chain, handler: (fn: unknown) => fn };
  return chain;
} }));
vi.mock("@/lib/emulation-auth", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));

import { listGuideTemplateRequests } from "@/lib/guides.functions";
import { listBusinessLeads } from "@/lib/business.functions";

describe.each([
  ["template requests", listGuideTemplateRequests, "guide_template_requests"],
  ["business leads", listBusinessLeads, "business_leads"],
] as const)("Admin %s access", (_name, fn, table) => {
  const list = fn as unknown as (args: { context: { userId: string; supabase: { from: ReturnType<typeof vi.fn> } }; data: { offset: number } }) => Promise<unknown>;
  function caller(data: { role: string } | null, error: unknown = null) {
    const query = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data, error }) };
    query.select.mockReturnValue(query); query.eq.mockReturnValue(query);
    const from = vi.fn().mockReturnValue(query);
    return { context: { userId: "signed-in-user", supabase: { from } }, data: { offset: 0 }, query };
  }
  beforeEach(() => vi.clearAllMocks());

  it("loads submissions for a verified admin without executing has_role", async () => {
    const request = caller({ role: "admin" });
    const result = { data: [], error: null };
    const read = { select: vi.fn(), order: vi.fn(), range: vi.fn().mockResolvedValue(result), then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve) };
    read.select.mockReturnValue(read); read.order.mockReturnValue(read);
    mocks.from.mockReturnValue(read);
    await expect(list(request)).resolves.toEqual([]);
    expect(request.context.supabase.from).toHaveBeenCalledWith("user_roles");
    expect(request.query.eq).toHaveBeenCalledWith("user_id", "signed-in-user");
    expect(request.query.eq).toHaveBeenCalledWith("role", "admin");
    expect(mocks.from).toHaveBeenCalledWith(table);
  });

  it.each([
    ["non-admin", null, null],
    ["failed role lookup", { role: "admin" }, { message: "permission denied" }],
    ["unexpected role", { role: "member" }, null],
  ])("refuses a %s before reading private submissions", async (_case, role, error) => {
    await expect(list(caller(role, error))).rejects.toThrow();
    expect(mocks.from).not.toHaveBeenCalled();
  });
});