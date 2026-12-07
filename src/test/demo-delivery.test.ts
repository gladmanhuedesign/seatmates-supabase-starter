import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ demo: true, insert: vi.fn(), provider: vi.fn(), fetch: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/demo.server", () => ({
  isDemoGroup: async () => mocks.demo,
  notificationRecipients: async (ids: string[]) => mocks.demo ? [] : ids,
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@lovable.dev/email-js", () => ({ EmailAPIError: class extends Error {}, sendLovableEmail: mocks.provider }));
import { notify } from "@/lib/notifications.server";
import { sendEmail } from "@/lib/email.server";
import { sendText } from "@/lib/sms.server";
beforeEach(() => {
  mocks.demo = true; vi.clearAllMocks();
  vi.stubEnv("LOVABLE_API_KEY", "test-key"); vi.stubEnv("TELNYX_API_KEY", "test-key"); vi.stubEnv("TELNYX_FROM_NUMBER", "+15555550100");
  vi.stubGlobal("fetch", mocks.fetch);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("demo delivery boundaries", () => {
  it("never creates an in-app notification or looks up email recipients for demo actions", async () => {
    await notify(["owner"], { groupId: "demo", kind: "trade", title: "Proposed swap" });
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.provider).not.toHaveBeenCalled();
  });
  it("never calls the email provider for demo-group emails even with credentials", async () => {
    expect(await sendEmail({ groupId: "demo", to: "nobody@example.invalid", subject: "Demo", html: "Demo", text: "Demo" })).toBe(false);
    expect(mocks.provider).not.toHaveBeenCalled();
  });
  it("never calls Telnyx for demo-group texts even with credentials", async () => {
    expect(await sendText("+15555550100", "Demo", "demo")).toBe(false);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("keeps ordinary email delivery enabled", async () => {
    mocks.demo = false; mocks.provider.mockResolvedValue({});
    expect(await sendEmail({ groupId: "normal", to: "nobody@example.invalid", subject: "Normal", html: "Normal", text: "Normal" })).toBe(true);
    expect(mocks.provider).toHaveBeenCalledOnce();
  });
});
