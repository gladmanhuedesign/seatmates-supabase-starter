import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { canSeeOffer, MEMBER_ROLES, profileNames, requireRole } from "./access.server";
import { directBlockState, readThread, reportsForGroup, requireThreadAccess } from "./chat.server";
import { ensureConversation } from "./chat-writer.server";
import { directMessageBlocked } from "./rules";

const uuid = z.string().uuid();

export const getGroupChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const conversation = await ensureConversation({ groupId: data.groupId, kind: "group" });
    const thread = await readThread(conversation, context.userId);
    const isAdmin = roles.includes("owner") || roles.includes("admin");
    const reports = isAdmin ? await reportsForGroup(data.groupId) : [];
    return { thread, reports, isAdmin };
  });

export const getOfferChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ offerId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await canSeeOffer(data.offerId, context.userId);
    if (!access.visible || !access.groupId) return null;
    const conversation = await ensureConversation({
      groupId: access.groupId,
      kind: "offer",
      offerId: data.offerId,
    });
    const thread = await readThread(conversation, context.userId);
    const { data: handoffs } = await db
      .from("handoffs")
      .select("id, buyer_id, seller_id")
      .eq("offer_id", data.offerId)
      .order("created_at", { ascending: false })
      .limit(1);
    const handoff = handoffs?.[0];
    let direct = null;
    if (handoff && (handoff.buyer_id === context.userId || handoff.seller_id === context.userId)) {
      const directConversation = await ensureConversation({
        groupId: access.groupId,
        kind: "direct",
        handoffId: handoff.id,
      });
      direct = await readThread(directConversation, context.userId);
    }
    return { thread, direct };
  });

export const sendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ conversationId: uuid, body: z.string().trim().min(1).max(2000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: conversation } = await db
      .from("conversations")
      .select("*")
      .eq("id", data.conversationId)
      .single();
    if (!conversation) throw new Error("Conversation not found");
    const { otherUserId } = await requireThreadAccess(conversation, context.userId);
    if (conversation.kind === "direct") {
      const blocks = await directBlockState(context.userId, otherUserId);
      if (directMessageBlocked(blocks.blockedByMe, blocks.blockedByThem)) {
        if (blocks.blockedByMe)
          throw new Error("Unblock this person before sending a private message");
        throw new Error("You can't send a private message to this person");
      }
    }
    const { error } = await db
      .from("chat_messages")
      .insert({
        conversation_id: conversation.id,
        sender_id: context.userId,
        kind: "user",
        body: data.body,
      });
    if (error) throw new Error("Couldn't send your message");
    await db
      .from("chat_settings")
      .upsert(
        {
          conversation_id: conversation.id,
          user_id: context.userId,
          last_read_at: new Date().toISOString(),
        },
        { onConflict: "conversation_id,user_id" },
      );
    return { ok: true };
  });

export const setChatMuted = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ conversationId: uuid, muted: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: conversation } = await db
      .from("conversations")
      .select("*")
      .eq("id", data.conversationId)
      .single();
    if (!conversation) throw new Error("Conversation not found");
    await requireThreadAccess(conversation, context.userId);
    await db
      .from("chat_settings")
      .upsert(
        { conversation_id: conversation.id, user_id: context.userId, muted: data.muted },
        { onConflict: "conversation_id,user_id" },
      );
    return { ok: true };
  });

export const reportChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        messageId: uuid,
        reason: z.enum(["harassment", "hate", "spam", "other"]),
        details: z.string().trim().max(500),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: message } = await db
      .from("chat_messages")
      .select("*, conversations(*)")
      .eq("id", data.messageId)
      .single();
    if (!message) throw new Error("Message not found");
    await requireThreadAccess(message.conversations, context.userId);
    if (message.kind !== "user" || message.sender_id === context.userId)
      throw new Error("This message can't be reported");
    const { error } = await db
      .from("message_reports")
      .insert({
        message_id: message.id,
        reporter_id: context.userId,
        reason: data.reason,
        details: data.details,
      });
    if (error)
      throw new Error("You've already reported this message, or the report couldn't be saved");
    return { ok: true };
  });

export const setUserBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: uuid, block: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.userId === context.userId) throw new Error("You can't block yourself");
    if (data.block) {
      await db
        .from("user_blocks")
        .upsert(
          { blocker_id: context.userId, blocked_id: data.userId },
          { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true },
        );
    } else {
      await db
        .from("user_blocks")
        .delete()
        .eq("blocker_id", context.userId)
        .eq("blocked_id", data.userId);
    }
    return { ok: true };
  });

export const getBlockedUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await db
      .from("user_blocks")
      .select("blocked_id")
      .eq("blocker_id", context.userId);
    const names = await profileNames((data ?? []).map((b) => b.blocked_id));
    return (data ?? []).map((b) => ({
      userId: b.blocked_id,
      name: names.get(b.blocked_id)?.name ?? "Member",
    }));
  });

export const resolveMessageReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ reportId: uuid, resolved: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: report } = await db
      .from("message_reports")
      .select("id, chat_messages(conversations(group_id))")
      .eq("id", data.reportId)
      .single();
    const groupId = (
      report?.chat_messages as unknown as { conversations: { group_id: string } } | null
    )?.conversations.group_id;
    if (!report || !groupId) throw new Error("Report not found");
    await requireRole(groupId, context.userId, ["owner", "admin"]);
    await db
      .from("message_reports")
      .update({
        status: data.resolved ? "resolved" : "open",
        reviewed_by: data.resolved ? context.userId : null,
        reviewed_at: data.resolved ? new Date().toISOString() : null,
      })
      .eq("id", report.id);
    return { ok: true };
  });
