import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), send: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = { inputValidator: () => chain, middleware: () => chain, handler: (fn: unknown) => fn };
    return chain;
  },
}));
vi.mock("@/lib/emulation-auth", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
vi.mock("@/lib/email.server", () => ({ sendEmail: mocks.send }));
vi.mock("@/lib/origin.server", () => ({ requestOrigin: () => "https://rowbird.app" }));

import { requestGuideTemplate } from "@/lib/guides.functions";

type Input = { email: string; team?: string; wants_updates: boolean; source: "guide:free-season-ticket-draft-template"; website?: string };
const handler = requestGuideTemplate as unknown as (args: { data: Input }) => Promise<{ status: string }>;
const input: Input = { email: "person@example.com", wants_updates: false, source: "guide:free-season-ticket-draft-template" };

describe("guide template request rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.send.mockResolvedValue(true);
  });

  it("ignores an obvious bot without storing or sending", async () => {
    await expect(handler({ data: { ...input, website: "bot-filled" } })).resolves.toEqual({ status: "unavailable" });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("allows only one email request per address in a rolling day", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    await expect(handler({ data: input })).resolves.toEqual({ status: "already" });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("stores a new request and sends with an idempotency key", async () => {
    mocks.rpc.mockResolvedValue({ data: "request-123", error: null });
    await expect(handler({ data: { ...input, team: "Detroit Tigers" } })).resolves.toEqual({ status: "sent" });
    expect(mocks.rpc).toHaveBeenCalledWith("request_guide_template", { p_email: "person@example.com", p_team: "Detroit Tigers", p_wants_updates: false, p_source: "guide:free-season-ticket-draft-template" });
    expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ idempotencyKey: "guide-template-request-123", subject: "Your season-ticket draft template" }));
  });

  it("keeps direct downloads usable when sending fails", async () => {
    mocks.rpc.mockResolvedValue({ data: "request-123", error: null });
    mocks.send.mockResolvedValue(false);
    await expect(handler({ data: input })).resolves.toEqual({ status: "unavailable" });
  });
});
