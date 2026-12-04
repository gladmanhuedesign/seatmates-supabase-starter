import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight } from "lucide-react";
import { TeamBadge } from "@/components/team-badge";
import { getStadiumPhoto } from "@/lib/stadium-photo.functions";
import type { TeamColors } from "@/lib/team-colors";
import { cachedPhotoData, PHOTO_CACHE_MS, stadiumImageUrl } from "@/lib/stadium-photo-cache";
import { photoSrcSet } from "@/lib/stadium-photo-library";

type Group = {
  id: string;
  name: string;
  team: string | null;
  season: string;
  leagueId: number | null;
  colors: TeamColors | null;
  roles: string[];
};

export function HomeGroupTile({ group }: { group: Group }) {
  const fetchPhoto = useServerFn(getStadiumPhoto);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const { data } = useQuery({
    queryKey: ["stadium-photo", group.team],
    queryFn: () => {
      const teamName = group.team;
      return teamName ? cachedPhotoData(teamName, () => fetchPhoto({ data: { teamName } })) : Promise.resolve({ photo: null });
    },
    enabled: !!group.team,
    staleTime: PHOTO_CACHE_MS,
    gcTime: Infinity,
  });
  const photo = data?.photo;
  const showPhoto = photo && failedUrl !== photo.url;

  return (
    <article className="group relative isolate overflow-hidden rounded-lg bg-field shadow-card transition-shadow hover:ring-1 hover:ring-chalk/30">
      <Link
        to="/g/$groupId"
        params={{ groupId: group.id }}
        className="relative flex min-h-64 flex-col justify-between p-5 pb-10 text-chalk outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      >
        {showPhoto && <img src={stadiumImageUrl(photo.url, 480)} srcSet={photoSrcSet(photo.url)} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" alt="" loading="lazy" onError={() => setFailedUrl(photo.url)} className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />}
        {group.colors && (
          <div
            aria-hidden
            className="absolute inset-0 -z-10 mix-blend-multiply"
            style={{ backgroundImage: `linear-gradient(135deg, ${group.colors.primary}d9 0%, ${group.colors.primary}99 45%, ${group.colors.secondary}b3 100%)` }}
          />
        )}
        <div className="absolute inset-0 -z-10 bg-linear-to-b from-tile-scrim/25 via-tile-scrim/35 to-tile-scrim/95" />
        <div className="flex items-start justify-between gap-3">
          <TeamBadge leagueId={group.leagueId} colors={group.colors} size={48} className="shrink-0" />
          <span className="ml-auto flex size-8 shrink-0 items-center justify-center rounded-full border border-chalk/25 bg-tile-scrim/30"><ArrowUpRight className="size-4" /></span>
        </div>
        <div className="mt-8 min-w-0">
          <h3 className="break-words text-2xl font-bold leading-tight">{group.name}</h3>
          <p className="mt-1 break-words text-sm font-medium text-chalk/90">{group.team ?? "No team"}</p>
          <p className="mt-2 text-xs text-chalk/70"><span className="font-mono">{group.season}</span> · {group.roles.join(", ")}</p>
        </div>
      </Link>
      {showPhoto && (
        <a href={photo.source} target="_blank" rel="noreferrer" title={`${photo.venue} · Photo: ${photo.credit}${photo.license ? ` (${photo.license})` : ""}`} className="absolute inset-x-5 bottom-3 max-w-full truncate text-right text-[10px] text-chalk/70 underline-offset-2 hover:text-chalk hover:underline focus-visible:outline-2 focus-visible:outline-primary">
          Photo: {photo.credit}{photo.license ? ` · ${photo.license}` : ""}{photo.source.includes('commons.wikimedia.org') ? ' · Wikimedia Commons' : ''}
        </a>
      )}
    </article>
  );
}