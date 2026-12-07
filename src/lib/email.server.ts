import { isDemoGroup } from "./demo.server";
import { EmailAPIError, sendLovableEmail } from "@lovable.dev/email-js";

// App emails go through Lovable's built-in email sending on the connected
// rowbird.app domain. Sending never blocks or fails the user's action: every
// problem is logged and reported as `false`. Without credentials (e.g. preview)
// this skips quietly.
const SENDER_DOMAIN = "updates.rowbird.app";
const FROM = { name: "Rowbird", address: "notifications@rowbird.app" };
const REPLY_TO = "privacy@rowbird.app";

export type OutgoingEmail = { to: string; subject: string; html: string; text: string; label?: string; idempotencyKey?: string; groupId?: string | null | undefined };

export async function sendEmail(email: OutgoingEmail): Promise<boolean> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) {
    console.warn("[email] Sending isn't available here; skipping email");
    return false;
  }
  try {
    if (email.groupId && await isDemoGroup(email.groupId)) return false;
    await sendLovableEmail(
      {
        to: email.to,
        from: FROM,
        reply_to: REPLY_TO,
        sender_domain: SENDER_DOMAIN,
        subject: email.subject,
        html: email.html,
        text: email.text,
        purpose: "transactional",
        label: email.label ?? "notification",
        idempotency_key: email.idempotencyKey ?? crypto.randomUUID(),
      },
      { apiKey, sendUrl: process.env["LOVABLE_SEND_URL"] },
    );
    return true;
  } catch (e) {
    if (e instanceof EmailAPIError) console.warn(`[email] not sent (${e.code ?? e.status})`);
    else console.error("[email] send failed", e);
    return false;
  }
}
