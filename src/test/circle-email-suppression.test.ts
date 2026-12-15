import { beforeEach, describe, expect, it, vi } from "vitest";
const sdk = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("@lovable.dev/email-js", async (original) => ({ ...await original<typeof import("@lovable.dev/email-js")>(), sendLovableEmail: sdk.send }));
import { EmailAPIError } from "@lovable.dev/email-js";
import { sendTemplateEmail } from "@/lib/email-templates/send-email";
beforeEach(() => { sdk.send.mockReset(); vi.stubEnv("LOVABLE_API_KEY", "mocked-test-only"); });
describe("Circle Friends managed email", () => {
 it("respects a managed unsubscribe without retrying", async () => { sdk.send.mockRejectedValue(new EmailAPIError(403,"Suppressed",null,"recipient_suppressed")); await expect(sendTemplateEmail("circle-event","fixture@example.test",{ idempotencyKey: "fixture-event", templateData: { title: "Game update" } })).resolves.toEqual({ sent: false, reason: "recipient_suppressed" }); expect(sdk.send).toHaveBeenCalledTimes(1); });
 it.each(["claimed","awarded","payment reminder","payment confirmed","tickets sent","new chat message","withdrawn","expired"])("sends the %s event using its idempotency key", async (kind) => { sdk.send.mockResolvedValue({}); const key = `fixture-${kind}`; await expect(sendTemplateEmail("circle-event","fixture@example.test",{ idempotencyKey:key,templateData:{title:kind} })).resolves.toEqual({sent:true}); expect(sdk.send).toHaveBeenCalledWith(expect.objectContaining({ to:"fixture@example.test", idempotency_key:key, purpose:"transactional", label:"circle-event" }),expect.anything()); });
});
