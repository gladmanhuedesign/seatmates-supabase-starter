import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { sendTemplateEmail } from "./email-templates/send-email";
import { emailAllowedForKind } from "./rules";
import { isDemoGroup } from "./demo.server";
import { sendText } from "./sms.server";

/** Canonical stored notification, never a recipient or message supplied by a browser/webhook. */
export async function deliverCircleNotification(id: string, texts = false) {
  try {
    const { data: n } = await db.from("notifications").select("*").eq("id", id).maybeSingle();
    if (!n || !n.event_key?.startsWith("circle-") || (n.group_id && await isDemoGroup(n.group_id))) return;
    const [{ data: p }, { data: u }] = await Promise.all([db.from("profiles").select("notify_offers, notify_trades, notify_group").eq("id", n.user_id).maybeSingle(), db.auth.admin.getUserById(n.user_id)]);
    if (!emailAllowedForKind(n.kind as "offer" | "handoff" | "trade" | "group", p)) return;
    const details: string[] = [];
    if (n.link?.startsWith("/friend/offer/")) {
      const offerId = n.link.split("/").pop();
      const { data: h } = await db.from("handoffs").select("id, amount_cents, pay_deadline, seller_id, status").eq("offer_id", offerId ?? "").eq("friend_user_id", n.user_id).eq("given_to_friend", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (h && h.amount_cents > 0 && !["lapsed", "complete"].includes(h.status)) {
        details.push(`Amount: $${(h.amount_cents / 100).toFixed(2)}`);
        if (h.pay_deadline) details.push(`Pay by: ${new Date(h.pay_deadline).toUTCString()}`);
        const { data: handles } = await db.from("profiles").select("venmo, cashapp, paypal, zelle").eq("id", h.seller_id).maybeSingle();
        for (const [app, handle] of Object.entries(handles ?? {})) if (handle) details.push(`${app}: ${handle}`);
      }
    }
    const link = `https://rowbird.app${n.link?.startsWith("/") ? n.link : "/friend"}`;
    if (u.user?.email && process.env["LOVABLE_API_KEY"]) await sendTemplateEmail("circle-event", u.user.email, { templateData: { title: n.title, body: n.body, link, details }, idempotencyKey: `circle-notification-${n.id}`, replyTo: "privacy@rowbird.app" });
    if (texts && u.user?.phone && u.user.phone_confirmed_at) await sendText(u.user.phone, `Rowbird: ${n.title}. ${n.body} ${details.join(" · ")} ${link} Reply STOP to opt out.`, n.group_id ?? undefined);
  } catch (e) { console.error("[circle delivery] notification failed", e); }
}
/** Unregistered contacts keep their token as the credential; linked recipients use their account. */
export async function deliverFriendHandoff(id: string, texts = false) {
  try {
    const { data: h } = await db.from("handoffs").select("*").eq("id", id).maybeSingle();
    if (!h?.given_to_friend || await isDemoGroup(h.group_id)) return;
    if (h.friend_user_id) {
      if (texts) return; // Linked events are delivered by the notifications webhook, not both webhooks.
      const { data: notices } = await db.from("notifications").select("id").like("event_key", `circle-handoff:${h.id}:%`);
      await Promise.all((notices ?? []).map((n) => deliverCircleNotification(n.id, texts)));
      return;
    }
    if (!h.friend_contact_id) return;
    const { data: i } = await db.from("offer_contact_invites").select("token, sent_via, circle_contacts(email, phone)").eq("offer_id", h.offer_id).eq("contact_id", h.friend_contact_id).maybeSingle();
    if (!i?.circle_contacts) return;
    const title = ({ awaiting_payment: "You got the game", payment_sent: "Payment recorded", awaiting_transfer: "Tickets on the way", transferred: "Tickets sent", complete: "Tickets received", lapsed: "Payment time ran out" } as Record<string, string>)[h.status] ?? "Your game update";
    const details = [h.amount_cents ? `Amount: $${(h.amount_cents / 100).toFixed(2)}` : "Free game"];
    if (h.pay_deadline) details.push(`Pay by: ${new Date(h.pay_deadline).toUTCString()}`);
    if (h.amount_cents > 0 && !["complete", "lapsed"].includes(h.status)) {
      const { data: handles } = await db.from("profiles").select("venmo, cashapp, paypal, zelle").eq("id", h.seller_id).maybeSingle();
      for (const [app, handle] of Object.entries(handles ?? {})) if (handle) details.push(`${app}: ${handle}`);
    }
    const link = `https://rowbird.app/claim/${i.token}`;
    const body = "The holder will arrange payment and ticket delivery with you. No Rowbird account is required.";
    const key = `circle-contact-${h.id}-${h.status}-${h.paid_marked_at ?? "initial"}`;
    if (i.circle_contacts.email && process.env["LOVABLE_API_KEY"]) await sendTemplateEmail("circle-event", i.circle_contacts.email, { templateData: { title, body, link, details }, idempotencyKey: key, replyTo: "privacy@rowbird.app" });
    if (texts && i.circle_contacts.phone && i.sent_via.includes("text")) await sendText(i.circle_contacts.phone, `Rowbird: ${title}. ${details.join(" · ")} ${link} Reply STOP to opt out.`, h.group_id);
  } catch (e) { console.error("[circle delivery] handoff failed", e); }
}
