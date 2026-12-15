import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth, requireEmulationReadAuth } from "@/lib/emulation-auth";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { canSeeOffer, MEMBER_ROLES, profileNames, requireRole } from "./access.server";
import { directBlockState, listChatInbox, readThread, reportsForGroup, requireThreadAccess } from "./chat.server";
import { ensureConversation } from "./chat-writer.server";
import { conversationKindForRecipients, directConversationKey, directMessageBlocked } from "./rules";

const uuid = z.string().uuid();

export const getGroupChat = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const conversation = await ensureConversation({ groupId: data.groupId, kind: "group" });
    const thread = await readThread(conversation, context.userId);
    const isAdmin = roles.includes("owner") || roles.includes("admin");
    const reports = isAdmin ? await reportsForGroup(data.groupId) : [];
    return { thread, reports, isAdmin };
  });

export const getChatInbox = createServerFn({ method: "GET" })
  .middleware([requireEmulationReadAuth])
  .handler(async ({ context }) => listChatInbox(context.userId));

export const getConversationChat = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ conversationId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: conversation } = await db
      .from("conversations")
      .select("*")
      .eq("id", data.conversationId)
      .single();
    if (!conversation) throw new Error("Conversation not found");
    return readThread(conversation, context.userId);
  });

export const getChatMembers = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const { data: roles } = await db
      .from("group_roles")
      .select("user_id")
      .eq("group_id", data.groupId)
      .in("role", MEMBER_ROLES);
    const memberIds = [...new Set((roles ?? []).map((r) => r.user_id))]
      .filter((id) => id !== context.userId);
    const names = await profileNames(memberIds);
    return memberIds
      .map((userId) => ({
        userId,
        name: names.get(userId)?.name ?? "Member",
        avatar: names.get(userId)?.avatar ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

export const getOlderChatMessages = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ conversationId: uuid, beforeId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: conversation } = await db.from("conversations").select("*").eq("id", data.conversationId).single();
    if (!conversation) throw new Error("Conversation not found");
    await requireThreadAccess(conversation, context.userId);
    const { data: anchor } = await db.from("chat_messages").select("id, created_at").eq("conversation_id", conversation.id).eq("id", data.beforeId).single();
    if (!anchor) throw new Error("Message not found");
    const page = await readThread(conversation, context.userId, { id: anchor.id, createdAt: anchor.created_at });
    return { messages: page.messages, hasOlder: page.hasOlder };
  });

export const startChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ groupId: uuid, participantIds: z.array(uuid).min(1).max(11) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const recipients = [...new Set(data.participantIds)].filter((id) => id !== context.userId);
    if (!recipients.length) throw new Error("Choose at least one other person");
    const { data: validRoles } = await db
      .from("group_roles")
      .select("user_id")
      .eq("group_id", data.groupId)
      .in("user_id", recipients)
      .in("role", MEMBER_ROLES);
    const validIds = new Set((validRoles ?? []).map((r) => r.user_id));
    if (recipients.some((id) => !validIds.has(id)))
      throw new Error("Everyone must be a member of the selected group");

    const kind = conversationKindForRecipients(recipients.length);
    const directKey = kind === "direct"
      ? directConversationKey(context.userId, recipients[0]!)
      : null;
    if (directKey) {
      const { data: existing } = await db
        .from("conversations")
        .select("id")
        .eq("group_id", data.groupId)
        .eq("kind", "direct")
        .eq("direct_key", directKey)
        .maybeSingle();
      if (existing) return { conversationId: existing.id };
    }

    let { data: conversation, error } = await db
      .from("conversations")
      .insert({
        group_id: data.groupId,
        kind,
        direct_key: directKey,
        offer_id: null,
        handoff_id: null,
      })
      .select("id")
      .single();
    if (!conversation && directKey) {
      const { data: existing } = await db
        .from("conversations")
        .select("id")
        .eq("group_id", data.groupId)
        .eq("direct_key", directKey)
        .maybeSingle();
      if (existing) return { conversationId: existing.id };
    }
    if (error || !conversation) throw new Error("Couldn't start the conversation");

    const { error: participantError } = await db
      .from("conversation_participants")
      .insert([context.userId, ...recipients].map((userId) => ({
        conversation_id: conversation.id,
        user_id: userId,
      })));
    if (participantError) {
      await db.from("conversations").delete().eq("id", conversation.id);
      if (directKey) {
        const { data: existing } = await db
          .from("conversations")
          .select("id")
          .eq("group_id", data.groupId)
          .eq("direct_key", directKey)
          .maybeSingle();
        if (existing) return { conversationId: existing.id };
      }
      throw new Error("Couldn't add people to the conversation");
    }
    return { conversationId: conversation.id };
  });

export const getOfferChat = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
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
      .eq("offer_id", data.offerId).eq("given_to_friend", false)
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
    if (conversation.kind === "friend") {
      const { data: offer } = await db.from("offers").select("holder_id").eq("id", conversation.offer_id!).single();
      const { data: sent, error } = await db.rpc("circle_send_message_for", { p_user: context.userId, p_offer_id: conversation.offer_id!, p_friend: conversation.friend_user_id!, p_body: data.body });
      if (error) throw new Error(error.message);
      const messageId = (sent as { message_id: string }).message_id;
      const { data: n } = await db.from("notifications").select("id").eq("event_key", `circle-chat:${messageId}`).maybeSingle();
      const { emailNotificationCopy } = await import("./notifications.server"); await emailNotificationCopy(n?.id);
      return { ok: true };
    }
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
  .middleware([requireEmulationReadAuth])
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
      .select("id, chat_messages(conversations(group_id, kind))")
      .eq("id", data.reportId)
      .single();
    const groupId = (
      report?.chat_messages as unknown as { conversations: { group_id: string; kind: string } } | null
    )?.conversations.group_id;
    if (!report || !groupId) throw new Error("Report not found");
    const kind = (report.chat_messages as unknown as { conversations: { kind: string } }).conversations.kind;
    if (kind === "friend") throw new Error("Group admins cannot review private friend messages");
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
