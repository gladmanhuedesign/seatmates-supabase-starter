import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { MEMBER_ROLES, profileNames, requireRole } from "./access.server";

export type ActivityItem = { id: string; at: string; kind: "joined" | "offer" | "claimed" | "trade"; text: string; link: string | null };

/**
 * Recent happenings in one group for members: joins, offers posted, offers claimed and trades.
 * Claimers are named only to the holder or buyer; trades still in progress show only to the two people in them.
 */
export async function groupActivity(groupId: string, me: string): Promise<ActivityItem[]> {
  await requireRole(groupId, me, MEMBER_ROLES);
  const [members, offers, handoffs, trades] = await Promise.all([
    db.from("group_members").select("user_id, created_at").eq("group_id", groupId).order("created_at", { ascending: false }).limit(10),
    db.from("offers").select("id, holder_id, created_at, team_games(opponent_name)").eq("group_id", groupId).order("created_at", { ascending: false }).limit(15),
    db.from("handoffs").select("id, offer_id, buyer_id, seller_id, created_at, offers(team_games(opponent_name))").eq("group_id", groupId).eq("given_to_friend", false).order("created_at", { ascending: false }).limit(15),
    db.from("trades").select("id, proposer_id, recipient_id, status, created_at, completed_at").eq("group_id", groupId).order("created_at", { ascending: false }).limit(20),
  ]);
  const ids = [
    ...(members.data ?? []).map((m) => m.user_id),
    ...(offers.data ?? []).map((o) => o.holder_id),
    ...(handoffs.data ?? []).flatMap((h) => [h.buyer_id, h.seller_id]).filter((id): id is string => !!id),
    ...(trades.data ?? []).flatMap((t) => [t.proposer_id, t.recipient_id]),
  ];
  const names = await profileNames(ids);
  const who = (id: string | null) => (id === me ? "You" : (id && names.get(id)?.name) || "A member");
  const items: ActivityItem[] = [];
  for (const m of members.data ?? []) items.push({ id: `j${m.user_id}`, at: m.created_at, kind: "joined", text: `${who(m.user_id)} joined the group`, link: null });
  for (const o of offers.data ?? []) {
    const opp = (o.team_games as unknown as { opponent_name: string } | null)?.opponent_name ?? "a game";
    items.push({ id: `o${o.id}`, at: o.created_at, kind: "offer", text: `${who(o.holder_id)} offered up vs ${opp}`, link: `/offer/${o.id}` });
  }
  for (const h of handoffs.data ?? []) {
    const opp = (h.offers as unknown as { team_games: { opponent_name: string } | null } | null)?.team_games?.opponent_name ?? "a game";
    const involved = h.buyer_id === me || h.seller_id === me;
    items.push({ id: `h${h.id}`, at: h.created_at, kind: "claimed", text: involved ? `${who(h.buyer_id)} claimed ${h.seller_id === me ? "your" : `${who(h.seller_id)}'s`} game vs ${opp}` : `${who(h.seller_id)}'s game vs ${opp} was claimed`, link: involved ? `/offer/${h.offer_id}` : null });
  }
  for (const t of trades.data ?? []) {
    const mine = t.proposer_id === me || t.recipient_id === me;
    if (t.status === "completed") items.push({ id: `t${t.id}`, at: t.completed_at ?? t.created_at, kind: "trade", text: `${who(t.proposer_id)} and ${who(t.recipient_id)} completed a trade`, link: mine ? `/g/${groupId}/trades/${t.id}` : null });
    else if (mine) items.push({ id: `t${t.id}`, at: t.created_at, kind: "trade", text: `${who(t.proposer_id)} proposed a trade to ${who(t.recipient_id) === "You" ? "you" : who(t.recipient_id)}`, link: `/g/${groupId}/trades/${t.id}` });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
}
