import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth, requireEmulationReadAuth } from "@/lib/emulation-auth";

export type NotificationView = { id: string; kind: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string };

export const getNotifications = createServerFn({ method: "GET" })
  .middleware([requireEmulationReadAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data } = await db
      .from("notifications")
      .select("id, kind, title, body, link, read_at, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    const items: NotificationView[] = (data ?? []).map((r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, link: r.link, readAt: r.read_at, createdAt: r.created_at }));
    return { items, unread: items.filter((i) => !i.readAt).length };
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ids: z.array(z.string().uuid()).max(100).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    let q = db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", context.userId).is("read_at", null);
    if (data.ids?.length) q = q.in("id", data.ids);
    await q;
    return { ok: true };
  });
