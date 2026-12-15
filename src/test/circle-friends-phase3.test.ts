import { describe, expect, it, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { friendStepText } from "@/components/friend-payment-panel";
import { requireThreadAccess } from "@/lib/chat.server";
const m = vi.hoisted(() => ({ holder: "holder", friend: "friend", offerError: null as unknown, send: vi.fn(), prefs: true, demo: false, notice: { id: "notice", event_key: "circle-claim:invite", user_id: "holder", kind: "offer", group_id: "group", title: "Friend wants your game", body: "Claimed", link: "/offer/offer" } }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
 from: (table: string) => { const q: Record<string, unknown> = {}; for (const k of ["select","eq","in","order","limit","like","or"]) q[k] = () => q; q["maybeSingle"] = async () => ({ data: table === "offers" ? { holder_id: m.holder } : table === "profiles" ? { notify_offers: m.prefs } : table === "notifications" ? m.notice : null }); return q; },
 rpc: async () => ({ error: m.offerError }), auth: { admin: { getUserById: async () => ({ data: { user: { email: "person@example.test", phone: null } } }) } },
} }));
vi.mock("@/lib/demo.server", () => ({ isDemoGroup: async () => m.demo }));
vi.mock("@/lib/email-templates/send-email", () => ({ sendTemplateEmail: m.send }));
vi.mock("@/lib/sms.server", () => ({ sendText: vi.fn() }));
import { deliverCircleNotification } from "@/lib/friend-delivery.server";
beforeEach(() => { m.prefs = true; m.demo = false; m.offerError = null; m.send.mockReset().mockResolvedValue({ sent: true }); vi.stubEnv("LOVABLE_API_KEY", "test-only-not-a-key"); });
describe("private friend chat authorization", () => {
 const c = { id: "thread", kind: "friend", group_id: "group", offer_id: "offer", friend_user_id: "friend", handoff_id: null, direct_key: null, created_at: "now" };
 it("lets exactly the holder and invited friend read", async () => { expect((await requireThreadAccess(c, "holder")).otherUserId).toBe("friend"); expect((await requireThreadAccess(c, "friend")).otherUserId).toBe("holder"); });
 it.each(["admin","member","other-friend"])("refuses %s", async (id) => { await expect(requireThreadAccess(c, id)).rejects.toThrow("only for the holder and friend"); });
 it("refuses a friend whose open offer access was removed", async () => { m.offerError = new Error("not found"); await expect(requireThreadAccess(c,"friend")).rejects.toThrow("no longer available"); });
});
describe("Circle Friends event delivery", () => {
 it("uses the stored event recipient and a stable idempotency key", async () => { await deliverCircleNotification("notice"); expect(m.send).toHaveBeenCalledWith("circle-event","person@example.test", expect.objectContaining({ idempotencyKey: "circle-notification-notice" })); });
 it("respects the existing per-type email preference", async () => { m.prefs = false; await deliverCircleNotification("notice"); expect(m.send).not.toHaveBeenCalled(); });
 it("never contacts a demo recipient", async () => { m.demo = true; await deliverCircleNotification("notice"); expect(m.send).not.toHaveBeenCalled(); });
 it("does not retry or bypass a suppressed recipient", async () => { m.send.mockResolvedValue({ sent: false, reason: "recipient_suppressed" }); await deliverCircleNotification("notice"); expect(m.send).toHaveBeenCalledTimes(1); });
});
describe("friend handoff steps", () => {
 it("shows the payment and ticket states", () => { expect(friendStepText("awaiting_payment","Dan")).toBe("Pay Dan"); expect(friendStepText("payment_sent","Dan")).toBe("Waiting for Dan to confirm"); expect(friendStepText("awaiting_transfer","Dan")).toBe("Tickets on the way"); expect(friendStepText("complete","Dan")).toBe("Tickets received"); });
});
