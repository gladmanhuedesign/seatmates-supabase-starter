import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth, requireEmulationReadAuth } from "@/lib/emulation-auth";
import { MEMBER_ROLES, profileNames, requireRole } from "./access.server";
import { requestOrigin } from "./origin.server";
import { lookingForSchema } from "./game-status";

const uuid = z.string().uuid();
const kindSchema = z.enum(["offer", "post", "swap"]);


/** What one of your games is doing now, for the Offer or trade sheet. */
export const getGameAction = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ groupId: uuid, gameId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const { holderGameState } = await import("./game-actions.server");
    const state = await holderGameState(data.groupId, context.userId, data.gameId);
    const names = await profileNames(state.swaps.map((s) => (s.proposerId === context.userId ? s.recipientId : s.proposerId)));
    return {
      kind: state.kind,
      offerId: state.offerId,
      post: state.post,
      swaps: state.swaps.map((s) => {
        const other = s.proposerId === context.userId ? s.recipientId : s.proposerId;
        return { tradeId: s.tradeId, sentByMe: s.proposerId === context.userId, withName: names.get(other)?.name ?? "Member" };
      }),
    };
  });

/**
 * Starts a choice for one of your games. Without `replace` it reports the current
 * state so the sheet can ask to switch; with it, the old state closes first.
 * Board posts are created/updated here; offers and swaps continue on their own pages.
 */
export const startGameAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        groupId: uuid,
        gameId: uuid,
        kind: kindSchema,
        replace: z.boolean(),
        lookingFor: lookingForSchema.nullable().optional(),
        note: z.string().trim().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireRole(data.groupId, context.userId, MEMBER_ROLES);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { holderGameState, clearGameState } = await import("./game-actions.server");
    const { data: held } = await db.from("seat_holdings").select("seat, team_games!inner(starts_at)").eq("group_id", data.groupId).eq("team_game_id", data.gameId).eq("holder_id", context.userId);
    if (!held?.length) throw new Error("You don't hold seats for that game");
    const startsAt = (held[0]?.team_games as unknown as { starts_at: string } | undefined)?.starts_at;
    if (startsAt && new Date(startsAt).getTime() <= Date.now()) throw new Error("That game has already started");
    const state = await holderGameState(data.groupId, context.userId, data.gameId);
    if (state.kind && state.kind !== data.kind) {
      if (!data.replace) return { ok: false as const, conflict: state.kind };
      await clearGameState(data.groupId, context.userId, data.gameId, data.kind, requestOrigin() ?? undefined);
    }
    if (data.kind === "post") {
      const { data: reserved } = await db.from("trade_reservations").select("seat").eq("group_id", data.groupId).eq("team_game_id", data.gameId).eq("holder_id", context.userId);
      if (reserved?.length) throw new Error("Those seats are reserved for an accepted trade");
      const fields = { note: data.note ?? "", looking_for: data.lookingFor ?? null };
      if (state.post && state.kind === "post") {
        await db.from("trade_posts").update(fields).eq("id", state.post.id).eq("status", "open");
      } else {
        const { error } = await db.from("trade_posts").insert({ group_id: data.groupId, user_id: context.userId, team_game_id: data.gameId, ...fields });
        if (error) throw new Error("Couldn't open this game to trades");
      }
    }
    return { ok: true as const, conflict: null };
  });
