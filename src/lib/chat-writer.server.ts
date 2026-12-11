import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

import type { ConversationKind } from "./chat-types";
import { getRequestHeader } from "@tanstack/react-start/server";
import { EMULATION_HEADER } from "./emulation-state";

export async function ensureConversation(input: {
  groupId: string;
  kind: ConversationKind;
  offerId?: string;
  handoffId?: string;
}) {
  const find = () => {
    let query = db
      .from("conversations")
      .select("*")
      .eq("group_id", input.groupId)
      .eq("kind", input.kind);
    if (input.offerId) query = query.eq("offer_id", input.offerId);
    if (input.handoffId) query = query.eq("handoff_id", input.handoffId);
    return query.maybeSingle();
  };
  const existing = await find();
  if (existing.data) return existing.data;
  // Empty chats are represented without creating records while inspecting another identity.
  if (getRequestHeader(EMULATION_HEADER)) return {
    id: input.handoffId ?? input.offerId ?? input.groupId, group_id: input.groupId,
    kind: input.kind, offer_id: input.offerId ?? null, handoff_id: input.handoffId ?? null,
    created_at: new Date().toISOString(), direct_key: null, friend_user_id: null,
  };
  const { data, error } = await db
    .from("conversations")
    .insert({
      group_id: input.groupId,
      kind: input.kind,
      offer_id: input.offerId ?? null,
      handoff_id: input.handoffId ?? null,
    })
    .select("*")
    .single();
  if (data) return data;
  const retry = await find();
  if (retry.data) return retry.data;
  throw error ?? new Error("Couldn't open the conversation");
}

export async function postSystemMessage(input: {
  groupId: string;
  kind: ConversationKind;
  offerId?: string;
  handoffId?: string;
  body: string;
  actionLabel?: string;
  tradeId?: string;
}) {
  const conversation = await ensureConversation(input);
  const metadata = {
    ...(input.actionLabel ? { actionLabel: input.actionLabel } : {}),
    ...(input.tradeId ? { tradeId: input.tradeId } : {}),
  };
  const { error } = await db
    .from("chat_messages")
    .insert({
      conversation_id: conversation.id,
      sender_id: null,
      kind: "system",
      body: input.body,
      metadata,
    });
  if (error) throw new Error("Couldn't post the automatic update");
}
