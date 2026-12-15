import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { avatarUrlFor } from "@/lib/avatar.server";
const input = z.object({ offerId: z.string().uuid(), friendUserId: z.string().uuid().optional() });
export const Route = createFileRoute("/api/public/friend-avatar")({ staticData: { sitemap: false }, server: { handlers: { POST: async ({ request }) => {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return new Response("Unauthorized", { status: 401 });
  const { data: auth, error: authError } = await db.auth.getUser(token);
  if (authError || !auth.user) return new Response("Unauthorized", { status: 401 });
  let data: unknown; try { data = await request.json(); } catch { return new Response("Invalid request", { status: 400 }); }
  const parsed = input.safeParse(data); if (!parsed.success) return new Response("Invalid request", { status: 400 });
  const { data: offer } = await db.from("offers").select("holder_id").eq("id", parsed.data.offerId).maybeSingle();
  if (!offer) return new Response("Not found", { status: 404 });
  let person: string;
  if (offer.holder_id === auth.user.id && parsed.data.friendUserId) {
    const { error } = await db.rpc("holder_friend_thread_for", { p_user: auth.user.id, p_offer_id: parsed.data.offerId, p_friend_user_id: parsed.data.friendUserId, p_before: new Date(0).toISOString() });
    if (error) return new Response("Not found", { status: 404 });
    person = parsed.data.friendUserId;
  } else {
    const { error } = await db.rpc("friend_offer_for", { p_user: auth.user.id, p_offer_id: parsed.data.offerId });
    if (error) return new Response("Not found", { status: 404 });
    person = offer.holder_id;
  }
  const { data: profile } = await db.from("profiles").select("avatar_url, avatar_path").eq("id", person).maybeSingle();
  return Response.json({ avatar_url: profile ? await avatarUrlFor(profile) : null }, { headers: { "Cache-Control": "private, no-store" } });
} } } });
