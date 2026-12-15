import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { deliverCircleNotification, deliverFriendHandoff } from "@/lib/friend-delivery.server";
const event = z.object({ schema: z.literal("public"), table: z.enum(["notifications", "handoffs"]), type: z.enum(["INSERT", "UPDATE"]), record: z.object({ id: z.string().uuid() }) });
function same(a: string, b: string) { if (a.length !== b.length) return false; let diff = 0; for (let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i); return diff === 0; }
export const Route = createFileRoute("/api/public/circle-events")({ staticData: { sitemap: false }, server: { handlers: { POST: async ({ request }) => {
  const secret = process.env["CIRCLE_EVENT_WEBHOOK_SECRET"];
  if (!secret) return new Response("Delivery not configured", { status: 503 });
  if (!same(request.headers.get("x-rowbird-webhook-secret") ?? "", secret)) return new Response("Unauthorized", { status: 401 });
  let input: unknown; try { input = await request.json(); } catch { return new Response("Invalid event", { status: 400 }); }
  const parsed = event.safeParse(input); if (!parsed.success) return new Response("Invalid event", { status: 400 });
  if (parsed.data.table === "notifications") await deliverCircleNotification(parsed.data.record.id, true);
  else await deliverFriendHandoff(parsed.data.record.id, true);
  return Response.json({ ok: true });
} } } });
