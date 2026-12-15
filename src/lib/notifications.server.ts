import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { notificationRecipients } from "./demo.server";
import { emailAllowedForKind } from "./rules";
import { sendEmail } from "./email.server";
import { genericEmail, groupReason, renderEmail, type EmailBody } from "./email-templates.server";

export type NotificationKind = "offer" | "handoff" | "trade" | "group";

/**
 * Records an in-app notification for each user and emails a copy.
 * Never throws: notifications must not block the action that caused them.
 */
export async function notify(
  userIds: string[],
  n: { groupId?: string | null; kind: NotificationKind; title: string; body?: string; link?: string | null; origin?: string | null; email?: EmailBody | undefined; inAppOnly?: boolean },
) {
  let ids = [...new Set(userIds.filter(Boolean))];
  try { ids = await notificationRecipients(ids, n.groupId); }
  catch (error) { console.error("[notify] delivery settings unavailable", error); return; }
  if (!ids.length) return;
  try {
    await db.from("notifications").insert(
      ids.map((user_id) => ({ user_id, group_id: n.groupId ?? null, kind: n.kind, title: n.title, body: n.body ?? "", link: n.link ?? null })),
    );
  } catch (e) {
    console.error("[notify] insert failed", e);
  }
  if (n.inAppOnly) return;
  await emailCopies(ids, n);
}

/** Emails a copy of an already-stored notification (e.g. one written by a database routine). Never throws. */
export async function emailNotificationCopy(notificationId: string | null | undefined, origin?: string | null) {
  if (!notificationId) return;
  try {
    const { data } = await db.from("notifications").select("user_id, group_id, kind, title, body, link, event_key").eq("id", notificationId).maybeSingle();
    if (!data) return;
    if (data.event_key?.startsWith("circle-")) { const { deliverCircleNotification } = await import("./friend-delivery.server"); await deliverCircleNotification(notificationId); return; }
    await emailCopies([data.user_id], { groupId: data.group_id, kind: data.kind as NotificationKind, title: data.title, body: data.body, link: data.link, origin: origin ?? null });
  } catch (e) {
    console.error("[notify] stored copy failed", e);
  }
}

async function emailCopies(
  ids: string[],
  n: { groupId?: string | null; kind: NotificationKind; title: string; body?: string; link?: string | null; origin?: string | null; email?: EmailBody | undefined },
) {
  const { data: prefRows } = await db
    .from("profiles")
    .select("id, notify_offers, notify_trades, notify_group")
    .in("id", ids);
  const prefsById = new Map((prefRows ?? []).map((p) => [p.id, p]));
  const { data: groupRow } = n.groupId ? await db.from("groups").select("name").eq("id", n.groupId).maybeSingle() : { data: null };
  const email = renderEmail(n.email ?? genericEmail({ title: n.title, body: n.body ?? null, link: n.link ?? null }), { origin: n.origin ?? null, reason: groupReason(groupRow?.name) });

  await Promise.all(
    ids.map(async (id) => {
      try {
        if (!emailAllowedForKind(n.kind, prefsById.get(id))) return;
        const { data } = await db.auth.admin.getUserById(id);
        const to = data.user?.email;
        if (!to) return;
        await sendEmail({ to, groupId: n.groupId, ...email });
      } catch (e) {
        console.error("[notify] email failed", e);
      }
    }),
  );
}

export async function groupAdmins(groupId: string) {
  const { data } = await db.from("group_roles").select("user_id").eq("group_id", groupId).in("role", ["owner", "admin"]);
  return [...new Set((data ?? []).map((r) => r.user_id))];
}

export async function groupMembers(groupId: string) {
  const { data } = await db.from("group_roles").select("user_id").eq("group_id", groupId).in("role", ["owner", "admin", "member"]);
  return [...new Set((data ?? []).map((r) => r.user_id))];
}
