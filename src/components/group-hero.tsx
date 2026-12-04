import { StadiumBanner } from "@/components/stadium-banner";
import { StadiumPhotoBanner } from "@/components/stadium-photo-banner";
import { useQuery } from "@tanstack/react-query";
import { groupQuery } from "@/lib/queries";
import { colorsFromRow, type TeamColorRow } from "@/lib/team-colors";

// Header style: "photo" (Wikimedia Commons) or "lookaround" (Apple Look Around). Flip to roll back.
const HEADER_STYLE: "photo" | "lookaround" = "photo";

type HeroTeam = (TeamColorRow & {
  name: string;
  venue_lat: number | null;
  venue_lng: number | null;
}) | null;

type HeroGroup = {
  id: string;
  name: string;
  team: HeroTeam;
  view: { lat: number; lng: number } | null;
};

/**
 * The stadium banner behind a group page's top bar. `compact` is the shorter
 * header used by a group's sub-pages (Game preferences, Trades, Ledger).
 */
export function GroupHero({ group, isAdmin, compact = false }: { group: HeroGroup; isAdmin: boolean; compact?: boolean }) {
  const Banner = HEADER_STYLE === "photo" ? StadiumPhotoBanner : StadiumBanner;
  const { data } = useQuery(groupQuery(group.id));
  const pkg = data?.pkg;
  const seatsLine = [pkg?.section ? `Sec ${pkg.section}` : null, pkg?.row ? `Row ${pkg.row}` : null].filter(Boolean).join(" · ") || null;
  const lat = group.team?.venue_lat;
  const lng = group.team?.venue_lng;
  return (
    <Banner
      compact={compact}
      groupId={group.id}
      title={group.team?.name ?? group.name}
      teamName={group.team?.name ?? null}
      venue={lat != null && lng != null ? { lat, lng } : null}
      view={group.view}
      isAdmin={isAdmin}
      groupName={group.name}
      seatsLine={seatsLine}
      leagueId={group.team?.league_id ?? null}
      colors={colorsFromRow(group.team)}
    />
  );
}
