import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { profileNames } from "./access.server";
import type { EmailBody } from "./email-templates.server";
import * as tpl from "./email-templates.server";

type Kind = "proposed" | "accepted" | "declined" | "countered";

/** Builds a trade email for `viewerId` showing the games each way and any cash, from their side. */
export async function tradeEmail(tradeId: string, viewerId: string, otherId: string, groupId: string, kind: Kind): Promise<EmailBody | undefined> {
  try {
    const [{ data: trade }, { data: items }, names] = await Promise.all([
      db.from("trades").select("cash_cents, cash_from, proposer_id").eq("id", tradeId).single(),
      db.from("trade_items").select("holder_id, seats, team_games(starts_at, opponent_name)").eq("trade_id", tradeId),
      profileNames([otherId]),
    ]);
    if (!trade) return undefined;
    const label = (i: { team_games: unknown }) => {
      const g = i.team_games as { starts_at: string; opponent_name: string } | null;
      return g ? `vs ${g.opponent_name} · ${new Date(g.starts_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })}` : "A game";
    };
    const youGive = (items ?? []).filter((i) => i.holder_id === viewerId).map(label);
    const youGet = (items ?? []).filter((i) => i.holder_id !== viewerId).map(label);
    const viewerIsProposer = trade.proposer_id === viewerId;
    const cashFromYou = trade.cash_from === (viewerIsProposer ? "proposer" : "recipient");
    const args = { other: names.get(otherId)?.name ?? "A member", youGive, youGet, cashCents: trade.cash_cents, cashFromYou, tradePath: `/g/${groupId}/trades/${tradeId}` };
    return kind === "proposed" ? tpl.tradeProposedEmail(args) : kind === "accepted" ? tpl.tradeAcceptedEmail(args) : kind === "declined" ? tpl.tradeDeclinedEmail(args) : tpl.tradeCounteredEmail(args);
  } catch {
    return undefined;
  }
}
