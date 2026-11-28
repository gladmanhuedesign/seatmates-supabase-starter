import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { emailAllowedForKind } from "./rules";
import { sendEmail } from "./email.server";

export type NotificationKind = "offer" | "handoff" | "trade" | "group";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Records an in-app notification for each user and emails a copy.
 * Never throws: notifications must not block the action that caused them.
 */
export async function notify(
  userIds: string[],
  n: { groupId?: string | null; kind: NotificationKind; title: string; body?: string; link?: string | null; origin?: string | null },
) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  try {
    await db.from("notifications").insert(
      ids.map((user_id) => ({ user_id, group_id: n.groupId ?? null, kind: n.kind, title: n.title, body: n.body ?? "", link: n.link ?? null })),
    );
  } catch (e) {
    console.error("[notify] insert failed", e);
  }
  const { data: prefRows } = await db
    .from("profiles")
    .select("id, notify_offers, notify_trades, notify_group")
    .in("id", ids);
  const prefsById = new Map((prefRows ?? []).map((p) => [p.id, p]));

  await Promise.all(
    ids.map(async (id) => {
      try {
        if (!emailAllowedForKind(n.kind, prefsById.get(id))) return;
        const { data } = await db.auth.admin.getUserById(id);
        const email = data.user?.email;
        if (!email) return;
        const url = n.link && n.origin ? `${n.origin}${n.link}` : null;
        const html = `<div style="font-family:system-ui,sans-serif;max-width:520px"><h2 style="margin:0 0 8px">${esc(n.title)}</h2>${n.body ? `<p style="color:#444">${esc(n.body)}</p>` : ""}${url ? `<p><a href="${esc(url)}" style="display:inline-block;background:#1f9d55;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Open Rowbird</a></p>` : ""}<p style="color:#888;font-size:12px">You're getting this because you're in a Rowbird group.</p></div>`;
        await sendEmail(email, n.title, html);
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
