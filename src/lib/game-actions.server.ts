import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { actionConflict, gameActionState, parseLookingFor, switchPrompt, type GameActionKind, type LookingFor } from "./game-status";
import { notify } from "./notifications.server";

export type HolderGameState = {
  kind: GameActionKind | null;
  offerId: string | null;
  post: { id: string; note: string; lookingFor: LookingFor | null } | null;
  swaps: { tradeId: string; proposerId: string; recipientId: string }[];
};

/** Pending trades that include this holder's seats for the game, in either direction. */
async function pendingSwaps(groupId: string, holderId: string, gameId: string) {
  const { data: items } = await db
    .from("trade_items")
    .select("trade_id, trades!inner(id, group_id, status, proposer_id, recipient_id)")
    .eq("team_game_id", gameId)
    .eq("holder_id", holderId)
    .eq("trades.group_id", groupId)
    .eq("trades.status", "pending");
  const seen = new Map<string, { tradeId: string; proposerId: string; recipientId: string }>();
  for (const i of items ?? []) {
    const t = i.trades as unknown as { id: string; proposer_id: string; recipient_id: string };
    seen.set(t.id, { tradeId: t.id, proposerId: t.proposer_id, recipientId: t.recipient_id });
  }
  return [...seen.values()];
}

export async function holderGameState(groupId: string, holderId: string, gameId: string): Promise<HolderGameState> {
  const [{ data: offers }, { data: posts }, swaps] = await Promise.all([
    db.from("offers").select("id, team_game_id, holder_id, status").eq("group_id", groupId).eq("team_game_id", gameId).eq("holder_id", holderId).in("status", ["open", "awarded"]),
    db.from("trade_posts").select("id, note, looking_for").eq("group_id", groupId).eq("team_game_id", gameId).eq("user_id", holderId).eq("status", "open").limit(1),
    pendingSwaps(groupId, holderId, gameId),
  ]);
  const post = posts?.[0];
  const kind = gameActionState({
    gameId,
    holderId,
    offers: offers ?? [],
    posts: post ? [{ gameId, userId: holderId }] : [],
    swaps: swaps.map(() => ({ gameId, holderId })),
  });
  return {
    kind,
    offerId: offers?.find((o) => o.status === "open")?.id ?? null,
    post: post ? { id: post.id, note: post.note, lookingFor: parseLookingFor(post.looking_for) } : null,
    swaps,
  };
}

/** Throws the switch question when the game is already doing something else. */
export async function assertGameFree(groupId: string, holderId: string, gameId: string, wanted: GameActionKind) {
  const state = await holderGameState(groupId, holderId, gameId);
  const conflict = actionConflict(state.kind, wanted);
  if (conflict) throw new Error(switchPrompt(conflict, wanted));
  return state;
}

/** Closes whatever the game is doing (other than `keep`) so a new choice can start. */
export async function clearGameState(groupId: string, holderId: string, gameId: string, keep: GameActionKind, origin?: string) {
  const state = await holderGameState(groupId, holderId, gameId);
  if (keep !== "offer" && state.offerId) {
    const { data: done } = await db.from("offers").update({ status: "withdrawn", tier_deadline: null }).eq("id", state.offerId).eq("status", "open").select("id");
    if (!done?.length) throw new Error("That offer was just awarded, so it can't be pulled back");
    const { notifyFriendsOfferClosed } = await import("./friend-notices.server");
    await notifyFriendsOfferClosed(state.offerId, "withdrawn");
  }
  if (keep !== "post" && state.post) {
    await db.from("trade_posts").update({ status: "closed" }).eq("id", state.post.id).eq("status", "open");
  }
  if (keep !== "swap") {
    for (const s of state.swaps) {
      const mine = s.proposerId === holderId;
      const { data: done } = await db.from("trades").update({ status: mine ? "cancelled" : "declined" }).eq("id", s.tradeId).eq("status", "pending").select("id");
      if (done?.length) {
        await notify([mine ? s.recipientId : s.proposerId], {
          groupId,
          kind: "trade",
          title: mine ? "A trade offered to you was cancelled" : "Your trade was declined",
          body: "The holder chose to do something else with that game.",
          link: `/g/${groupId}/trades/${s.tradeId}`,
          ...(origin ? { origin } : {}),
        });
      }
    }
  }
}
