import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getStadiumPhoto } from "@/lib/stadium-photo.functions";
import { StadiumBanner } from "@/components/stadium-banner";
import { GroupHeading } from "@/components/group-heading";
import { cachedPhotoData, PHOTO_CACHE_MS, stadiumImageUrl } from "@/lib/stadium-photo-cache";
import { photoSrcSet } from "@/lib/stadium-photo-library";
import { GroupHeaderOverlay } from "@/components/group-header-overlay";

type Props = Parameters<typeof StadiumBanner>[0];

/** Wikimedia Commons stadium photo header. Falls back to the Apple Look Around banner when no photo is found. */
export function StadiumPhotoBanner(props: Props) {
  const fetchPhoto = useServerFn(getStadiumPhoto);
  const { data, isPending } = useQuery({
    queryKey: ["stadium-photo", props.teamName],
    queryFn: () => {
      const teamName = props.teamName;
      return teamName ? cachedPhotoData(teamName, () => fetchPhoto({ data: { teamName } })) : Promise.resolve({ photo: null });
    },
    enabled: !!props.teamName,
    staleTime: PHOTO_CACHE_MS,
    gcTime: Infinity,
  });
  const photo = data?.photo;
  const compact = !!props.compact;

  if (!props.teamName || (!isPending && !photo)) return <StadiumBanner {...props} />;

  return (
    <div className="absolute inset-0 bg-linear-to-br from-field to-background">
      {photo && (
        <img src={stadiumImageUrl(photo.url)} srcSet={photoSrcSet(photo.url)} sizes="100vw" alt="" aria-hidden fetchPriority="high" className="absolute inset-0 size-full object-cover opacity-60 grayscale" />
      )}
      <GroupHeaderOverlay colors={props.colors} />
      <div className={`absolute inset-x-0 z-20 mx-auto flex max-w-6xl flex-col items-stretch gap-1 px-4 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:px-6 ${compact ? "bottom-2" : "bottom-4"}`}>
        <div className="min-w-0">
          <GroupHeading teamName={props.title} detail={[photo?.venue, props.seatsLine].filter(Boolean).join(" · ") || null} leagueId={props.leagueId} colors={props.colors} compact={compact} />
        </div>
        {photo && (
          <a href={photo.source} target="_blank" rel="noreferrer" className="min-w-0 truncate text-right text-[10px] text-chalk/60 drop-shadow hover:text-chalk/90 sm:max-w-[45%]">
            Photo: {photo.credit}{photo.license ? ` (${photo.license})` : ""}{photo.source.includes('commons.wikimedia.org') ? ', Wikimedia Commons' : ''}
          </a>
        )}
      </div>
    </div>
  );
}
