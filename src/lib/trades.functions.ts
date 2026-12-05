import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth, requireEmulationReadAuth } from "@/lib/emulation-auth";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { Tables } from "@/integrations/supabase/types";
import { MEMBER_ROLES, profileNames, requireRole } from "./access.server";
import { postSystemMessage } from "./chat-writer.server";
import { notify } from "./notifications.server";
import { requestOrigin } from "./origin.server";
import { lookingForSchema, parseLookingFor } from "./game-status";
import { formatMoney, tradeSeatsLocked, tradeTermsError, tradeCompletionReady, type Preference } from "./rules";

const uuid = z.string().uuid();
const termsSchema = z.object({
  myGameIds: z.array(uuid).max(200),
  theirGameIds: z.array(uuid).max(200),
  cashCents: z.number().int().min(0).max(100_000_000),
  cashFrom: z.enum(["proposer", "recipient"]).nullable(),
  note: z.string().trim().max(300),
});

export type TradeGame = { id: string; startsAt: string; opponent: string; logo: string | null };
export type TradeItemView = {
  id: string;
  gameId: string;
  holderId: string;
  seats: string[];
  game: TradeGame;
};
export type TradeView = {
  id: string;
  groupId: string;
  proposerId: string;
  recipientId: string;
  proposerName: string;
  recipientName: string;
  status: "pending" | "accepted" | "completed" | "declined" | "cancelled" | "countered";
  cashCents: number;
  cashFrom: string | null;
  note: string;
  counterOf: string | null;
  createdAt: string;
  acceptedAt: string | null;
  proposerReceivedAt: string | null;
  recipientReceivedAt: string | null;
  cashSentAt: string | null;
  cashReceivedAt: string | null;
  completedAt: string | null;
  confirmationsComplete: boolean;
  items: TradeItemView[];
};

async function tradeViews(rows: Tables<"trades">[]): Promise<TradeView[]> {
  if (!rows.length) return [];
  const ids = rows.map((t) => t.id);
  const { data: itemRows } = await db
    .from("trade_items")
    .select("*, team_games(id, starts_at, opponent_name, opponent_logo)")
    .in("trade_id", ids);
  const names = await profileNames(rows.flatMap((t) => [t.proposer_id, t.recipient_id]));
  return rows.map((t) => ({
    id: t.id,
    groupId: t.group_id,
    proposerId: t.proposer_id,
    recipientId: t.recipient_id,
    proposerName: names.get(t.proposer_id)?.name ?? "Member",
    recipientName: names.get(t.recipient_id)?.name ?? "Member",
    status: t.status as TradeView["status"],
    cashCents: t.cash_cents,
    cashFrom: t.cash_from,
    note: t.note,
    counterOf: t.counter_of,
    createdAt: t.created_at,
    acceptedAt: t.accepted_at,
    proposerReceivedAt: t.proposer_received_at,
    recipientReceivedAt: t.recipient_received_at,
    cashSentAt: t.cash_sent_at,
    cashReceivedAt: t.cash_received_at,
    completedAt: t.completed_at,
    confirmationsComplete: tradeCompletionReady(!!t.proposer_received_at, !!t.recipient_received_at, t.cash_cents, !!t.cash_sent_at, !!t.cash_received_at),
    items: (itemRows ?? [])
      .filter((i) => i.trade_id === t.id)
      .map((i) => {
        const game = i.team_games as unknown as {
          id: string;
          starts_at: string;
          opponent_name: string;
          opponent_logo: string | null;
        };
        return {
          id: i.id,
          gameId: i.team_game_id,
          holderId: i.holder_id,
          seats: i.seats,
          game: {
            id: game.id,
            startsAt: game.starts_at,
            opponent: game.opponent_name,
            logo: game.opponent_logo,
          },
        };
      }),
  }));
}

async function requireTradeAccess(tradeId: string, userId: string) {
  const { data: trade } = await db.from("trades").select("*").eq("id", tradeId).single();
  if (!trade) throw new Error("Trade not found");
  const roles = await requireRole(trade.group_id, userId, MEMBER_ROLES);
  const isAdmin = roles.includes("owner") || roles.includes("admin");
  if (trade.proposer_id !== userId && trade.recipient_id !== userId && !isAdmin)
    throw new Error("This proposal is private to the two members");
  return { trade, roles, isAdmin };
}

async function buildTradeItems(
  groupId: string,
  proposerId: string,
  recipientId: string,
  myGameIds: string[],
  theirGameIds: string[],
) {
  const wanted = [...new Set([...myGameIds, ...theirGameIds])];
  const [{ data: holdings }, { data: offers }, { data: reservations }] = await Promise.all([
    db
      .from("seat_holdings")
      .select("team_game_id, seat, holder_id")
      .eq("group_id", groupId)
      .in("team_game_id", wanted.length ? wanted : ["00000000-0000-0000-0000-000000000000"]),
    db
      .from("offers")
      .select("team_game_id, holder_id, seats")
      .eq("group_id", groupId)
      .in("status", ["open", "awarded"]),
    db.from("trade_reservations").select("team_game_id, seat").eq("group_id", groupId),
  ]);
  const items: { team_game_id: string; holder_id: string; seats: string[] }[] = [];
  for (const [holderId, gameIds] of [
    [proposerId, myGameIds],
    [recipientId, theirGameIds],
  ] as const) {
    for (const gameId of new Set(gameIds)) {
      const seats = (holdings ?? [])
        .filter((h) => h.team_game_id === gameId && h.holder_id === holderId)
        .map((h) => h.seat)
        .sort();
      if (!seats.length)
        throw new Error("One of the selected games isn't held by that member anymore");
      const locked = (offers ?? []).some(
        (o) =>
          o.holder_id === holderId && o.team_game_id === gameId && tradeSeatsLocked(seats, o.seats),
      );
      if (locked) throw new Error("Finish or withdraw the active offer before trading those seats");
      if ((reservations ?? []).some((r) => r.team_game_id === gameId && seats.includes(r.seat))) throw new Error("Those seats are reserved for an accepted trade");
      items.push({ team_game_id: gameId, holder_id: holderId, seats });
    }
  }
  return items;
}

async function createTradeRecord(input: {
  groupId: string;
  proposerId: string;
  recipientId: string;
  myGameIds: string[];
  theirGameIds: string[];
  cashCents: number;
  cashFrom: "proposer" | "recipient" | null;
  note: string;
  counterOf?: string;
}) {
  await requireRole(input.groupId, input.proposerId, MEMBER_ROLES);
  await requireRole(input.groupId, input.recipientId, MEMBER_ROLES);
  if (input.proposerId === input.recipientId) throw new Error("Choose another member");
  const invalid = tradeTermsError({
    myGameIds: input.myGameIds,
    theirGameIds: input.theirGameIds,
    cashCents: input.cashCents,
    cashFrom: input.cashFrom,
  });
  if (invalid) throw new Error(invalid);
  if (!input.counterOf) {
    const { assertGameFree } = await import("./game-actions.server");
    for (const gameId of new Set(input.myGameIds)) await assertGameFree(input.groupId, input.proposerId, gameId, "swap");
  }
  const items = await buildTradeItems(
    input.groupId,
    input.proposerId,
    input.recipientId,
    input.myGameIds,
    input.theirGameIds,
  );
  const cashFrom =
    input.cashCents > 0
      ? input.cashFrom === "proposer"
        ? input.proposerId
        : input.recipientId
      : null;
  const { data: trade, error } = await db
    .from("trades")
    .insert({
      group_id: input.groupId,
      proposer_id: input.proposerId,
      recipient_id: input.recipientId,
      cash_cents: input.cashCents,
      cash_from: cashFrom,
      note: input.note,
      counter_of: input.counterOf ?? null,
    })
    .select("id")
    .single();
  if (error || !trade) throw new Error("Couldn't save the trade");
  const { error: itemError } = items.length
    ? await db.from("trade_items").insert(items.map((i) => ({ ...i, trade_id: trade.id })))
    : { error: null };
  if (itemError) {
    await db.from("trades").delete().eq("id", trade.id);
    throw new Error("Couldn't save the games in this trade");
  }
  return trade.id;
}

export const getTrades = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const isAdmin = roles.includes("owner") || roles.includes("admin");
    const [{ data: roleRows }, { data: holdingRows }, { data: offerRows }, { data: postRows }, { data: preferenceRows }] =
      await Promise.all([
        db
          .from("group_roles")
          .select("user_id")
          .eq("group_id", data.groupId)
          .in("role", MEMBER_ROLES),
        db
          .from("seat_holdings")
          .select(
            "team_game_id, seat, holder_id, team_games(id, starts_at, opponent_name, opponent_logo, status)",
          )
          .eq("group_id", data.groupId),
        db
          .from("offers")
          .select("team_game_id, holder_id, seats")
          .eq("group_id", data.groupId)
          .in("status", ["open", "awarded"]),
        db
          .from("trade_posts")
          .select("*")
          .eq("group_id", data.groupId)
          .eq("status", "open")
          .order("created_at", { ascending: false }),
        db
          .from("game_preferences")
          .select("user_id, team_game_id, preference")
          .eq("group_id", data.groupId),
      ]);
    const memberIds = [...new Set((roleRows ?? []).map((r) => r.user_id))];
    const memberPrefs: Record<string, Record<string, Preference>> = {};
    for (const row of preferenceRows ?? []) {
      const prefs = memberPrefs[row.user_id] ?? {};
      prefs[row.team_game_id] = row.preference as Preference;
      memberPrefs[row.user_id] = prefs;
    }
    const names = await profileNames([...memberIds, ...(postRows ?? []).map((p) => p.user_id)]);
    const gameMap = new Map<
      string,
      { game: TradeGame; holders: { userId: string; seats: string[] }[] }
    >();
    for (const h of holdingRows ?? []) {
      const g = h.team_games as unknown as {
        id: string;
        starts_at: string;
        opponent_name: string;
        opponent_logo: string | null;
        status: string;
      };
      if (g.status !== "scheduled") continue;
      const current = gameMap.get(g.id) ?? {
        game: { id: g.id, startsAt: g.starts_at, opponent: g.opponent_name, logo: g.opponent_logo },
        holders: [],
      };
      let holder = current.holders.find((x) => x.userId === h.holder_id);
      if (!holder && h.holder_id) {
        holder = { userId: h.holder_id, seats: [] };
        current.holders.push(holder);
      }
      holder?.seats.push(h.seat);
      gameMap.set(g.id, current);
    }
    let tradeQuery = db
      .from("trades")
      .select("*")
      .eq("group_id", data.groupId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (!isAdmin)
      tradeQuery = tradeQuery.or(
        `proposer_id.eq.${context.userId},recipient_id.eq.${context.userId}`,
      );
    const { data: tradeRows } = await tradeQuery;
    const trades = await tradeViews(tradeRows ?? []);
    const { data: reserved } = await db.from("trade_reservations").select("team_game_id, seat, holder_id").eq("group_id", data.groupId);
    const postGameIds = [...new Set((postRows ?? []).map((p) => p.team_game_id))];
    const { data: postGames } = postGameIds.length
      ? await db
          .from("team_games")
          .select("id, starts_at, opponent_name, opponent_logo")
          .in("id", postGameIds)
      : { data: [] };
    const postGameMap = new Map((postGames ?? []).map((g) => [g.id, g]));
    return {
      me: context.userId,
      isAdmin,
      members: memberIds.map((id) => ({ userId: id, name: names.get(id)?.name ?? "Member" })),
      memberPrefs,
      games: [...gameMap.values()].sort((a, b) => a.game.startsAt.localeCompare(b.game.startsAt)),
      offers: [...(offerRows ?? []), ...(reserved ?? []).map((r) => ({ team_game_id: r.team_game_id, holder_id: r.holder_id, seats: [r.seat] }))],
      trades,
      posts: (postRows ?? []).map((p) => {
        const g = postGameMap.get(p.team_game_id);
        return {
          id: p.id,
          userId: p.user_id,
          name: names.get(p.user_id)?.name ?? "Member",
          gameId: p.team_game_id,
          game: g
            ? ({
                id: g.id,
                startsAt: g.starts_at,
                opponent: g.opponent_name,
                logo: g.opponent_logo,
              } as TradeGame)
            : null,
          note: p.note,
          lookingFor: parseLookingFor(p.looking_for),
          createdAt: p.created_at,
        };
      }),
    };
  });

export const getTrade = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ tradeId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { trade, isAdmin } = await requireTradeAccess(data.tradeId, context.userId);
    const view = (await tradeViews([trade]))[0] ?? null;
    return {
      trade: view,
      isAdmin,
      isProposer: trade.proposer_id === context.userId,
      isRecipient: trade.recipient_id === context.userId,
    };
  });

export const createTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => termsSchema.extend({ groupId: uuid, recipientId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const id = await createTradeRecord({ ...data, proposerId: context.userId });
    const names = await profileNames([context.userId]);
    await notify([data.recipientId], { groupId: data.groupId, kind: "trade", title: `${names.get(context.userId)?.name ?? "Someone"} proposed a trade`, body: "Review it to accept, decline or counter.", link: `/g/${data.groupId}/trades/${id}`, origin: requestOrigin(), email: await (await import("./trade-email.server")).tradeEmail(id, data.recipientId, context.userId, data.groupId, "proposed") });
    return { id };
  });

export const respondToTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ tradeId: uuid, action: z.enum(["accept", "decline", "cancel"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { trade } = await requireTradeAccess(data.tradeId, context.userId);
    if (trade.status !== "pending") throw new Error("This trade has already been answered");
    if (data.action === "accept") {
      if (trade.recipient_id !== context.userId) throw new Error("Only the recipient can accept");
      const { data: ownItems } = await db.from("trade_items").select("team_game_id").eq("trade_id", trade.id);
      const tradedGames = [...new Set((ownItems ?? []).map((i) => i.team_game_id))];
      const { data: rivalItems } = tradedGames.length
        ? await db.from("trade_items").select("trade_id, trades!inner(id, status, group_id, proposer_id, recipient_id)").in("team_game_id", tradedGames).eq("trades.status", "pending").eq("trades.group_id", trade.group_id).neq("trade_id", trade.id)
        : { data: [] };
      const { error } = await db.rpc("accept_trade", {
        p_trade_id: trade.id,
        p_user_id: context.userId,
      });
      if (error) throw new Error(error.message);
      const view = (await tradeViews([{ ...trade, status: "accepted" }]))[0];
      if (view) {
        const proposerGames = view.items
          .filter((i) => i.holderId === view.proposerId)
          .map((i) => `vs ${i.game.opponent}`);
        const recipientGames = view.items
          .filter((i) => i.holderId === view.recipientId)
          .map((i) => `vs ${i.game.opponent}`);
        const parts = [
          `${view.proposerName} gives ${proposerGames.length ? proposerGames.join(", ") : "no games"}`,
          `${view.recipientName} gives ${recipientGames.length ? recipientGames.join(", ") : "no games"}`,
        ];
        if (view.cashCents > 0)
          parts.push(
            `${view.cashFrom === view.proposerId ? view.proposerName : view.recipientName} pays ${formatMoney(view.cashCents)}`,
          );
        try {
          await postSystemMessage({
            groupId: view.groupId,
            kind: "group",
            body: `Trade accepted; seats reserved until both members confirm the exchange. ${parts.join("; ")}.`,
            tradeId: view.id,
          });
        } catch {
          // The accepted trade is already durable; a chat problem must not undo it.
        }
      }
      const rivals = new Map((rivalItems ?? []).map((i) => {
        const t = i.trades as unknown as { id: string; proposer_id: string; recipient_id: string };
        return [t.id, t] as const;
      }));
      if (rivals.size) {
        const { data: declined } = await db.from("trades").select("id").in("id", [...rivals.keys()]).eq("status", "declined");
        for (const d of declined ?? []) {
          const t = rivals.get(d.id);
          if (!t) continue;
          const others = [t.proposer_id, t.recipient_id].filter((id) => id !== trade.proposer_id && id !== trade.recipient_id);
          await notify(others, { groupId: trade.group_id, kind: "trade", title: "This game was traded", body: "Your proposal for it was closed because the holder accepted another trade.", link: `/g/${trade.group_id}/trades/${t.id}`, origin: requestOrigin() });
        }
      }
      await notify([trade.proposer_id], { groupId: trade.group_id, kind: "trade", title: "Your trade was accepted", body: "Seats are reserved. Exchange tickets and confirm receipt to complete the trade.", link: `/g/${trade.group_id}/trades/${trade.id}`, origin: requestOrigin(), email: await (await import("./trade-email.server")).tradeEmail(trade.id, trade.proposer_id, trade.recipient_id, trade.group_id, "accepted") });
      return { ok: true, status: "accepted" as const };
    }
    if (data.action === "decline" && trade.recipient_id !== context.userId)
      throw new Error("Only the recipient can decline");
    if (data.action === "cancel" && trade.proposer_id !== context.userId)
      throw new Error("Only the proposer can cancel");
    const status = data.action === "decline" ? "declined" : "cancelled";
    const { data: updated } = await db
      .from("trades")
      .update({ status })
      .eq("id", trade.id)
      .eq("status", "pending")
      .select("id");
    if (!updated?.length) throw new Error("This trade was just answered");
    await notify([status === "declined" ? trade.proposer_id : trade.recipient_id], { groupId: trade.group_id, kind: "trade", title: status === "declined" ? "Your trade was declined" : "A trade offered to you was cancelled", link: `/g/${trade.group_id}/trades/${trade.id}`, origin: requestOrigin(), email: status === "declined" ? await (await import("./trade-email.server")).tradeEmail(trade.id, trade.proposer_id, trade.recipient_id, trade.group_id, "declined") : undefined });
    return { ok: true, status: status as "declined" | "cancelled" };
  });

export const confirmTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ tradeId: uuid, action: z.enum(["tickets_received", "cash_sent", "cash_received", "cancel"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { trade } = await requireTradeAccess(data.tradeId, context.userId);
    if (context.userId !== trade.proposer_id && context.userId !== trade.recipient_id) throw new Error("Only the two members can confirm the exchange");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    if (trade.status === "completed") return { status: "completed" };
    const { data: status, error } = await db.rpc("confirm_trade", { p_trade_id: trade.id, p_user_id: context.userId, p_action: data.action });
    if (error) throw new Error(error.message);
    const completed = status === "completed";
    const cancelled = status === "cancelled";
    await notify([trade.proposer_id, trade.recipient_id].filter((id) => id !== context.userId), { groupId: trade.group_id, kind: "trade", title: completed ? "Trade complete" : cancelled ? "Trade cancelled" : "Trade confirmation updated", body: completed ? "Both members confirmed; seat ownership has moved." : cancelled ? "The reserved seats have been released." : "Review the ticket and cash confirmations.", link: `/g/${trade.group_id}/trades/${trade.id}`, origin: requestOrigin() });
    if (completed || cancelled) {
      try { await postSystemMessage({ groupId: trade.group_id, kind: "group", body: completed ? "Trade complete. Both members confirmed the exchange; seat ownership has moved." : "Trade cancelled; reserved seats have been released.", tradeId: trade.id }); } catch { /* Notifications cannot undo a completed exchange. */ }
    }
    return { status: status ?? "accepted" };
  });

export const counterTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => termsSchema.extend({ tradeId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { trade } = await requireTradeAccess(data.tradeId, context.userId);
    if (trade.status !== "pending") throw new Error("This trade has already been answered");
    if (trade.recipient_id !== context.userId) throw new Error("Only the recipient can counter");
    const id = await createTradeRecord({
      groupId: trade.group_id,
      proposerId: context.userId,
      recipientId: trade.proposer_id,
      myGameIds: data.myGameIds,
      theirGameIds: data.theirGameIds,
      cashCents: data.cashCents,
      cashFrom: data.cashFrom,
      note: data.note,
      counterOf: trade.id,
    });
    const { data: updated } = await db
      .from("trades")
      .update({ status: "countered" })
      .eq("id", trade.id)
      .eq("status", "pending")
      .select("id");
    if (!updated?.length) {
      await db.from("trades").delete().eq("id", id);
      throw new Error("This trade was just answered");
    }
    await notify([trade.proposer_id], { groupId: trade.group_id, kind: "trade", title: "You got a counter-offer", body: "Your trade was countered with new terms.", link: `/g/${trade.group_id}/trades/${id}`, origin: requestOrigin(), email: await (await import("./trade-email.server")).tradeEmail(id, trade.proposer_id, trade.recipient_id, trade.group_id, "countered") });
    return { id };
  });

export const createTradePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ groupId: uuid, gameId: uuid, note: z.string().trim().max(200), lookingFor: lookingForSchema.nullable().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    await buildTradeItems(data.groupId, context.userId, context.userId, [data.gameId], []);
    const { assertGameFree } = await import("./game-actions.server");
    const state = await assertGameFree(data.groupId, context.userId, data.gameId, "post");
    if (state.post) throw new Error("That game is already open to trades");
    const { error } = await db
      .from("trade_posts")
      .insert({
        group_id: data.groupId,
        user_id: context.userId,
        team_game_id: data.gameId,
        note: data.note,
        looking_for: data.lookingFor ?? null,
      });
    if (error) throw new Error("Couldn't post this game");
    return { ok: true };
  });

export const closeTradePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ postId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: post } = await db
      .from("trade_posts")
      .select("id, group_id, user_id")
      .eq("id", data.postId)
      .single();
    if (!post) throw new Error("Trade board post not found");
    const roles = await requireRole(post.group_id, context.userId, MEMBER_ROLES);
    if (post.user_id !== context.userId && !roles.includes("owner") && !roles.includes("admin"))
      throw new Error("Only the member who posted it can remove it");
    await db
      .from("trade_posts")
      .update({ status: "closed" })
      .eq("id", post.id)
      .eq("status", "open");
    return { ok: true };
  });
