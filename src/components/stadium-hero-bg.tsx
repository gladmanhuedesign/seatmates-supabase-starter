import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pause, Play } from "lucide-react";
import { getHomeStadiumPhotos } from "@/lib/stadium-photo.functions";
import { cachedPhotoData, PHOTO_CACHE_MS, stadiumImageUrl, type StadiumPhoto } from "@/lib/stadium-photo-cache";
import { photoSrcSet } from "@/lib/stadium-photo-library";

function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const left = b[i]; const right = b[j];
    if (left !== undefined && right !== undefined) { b[i] = right; b[j] = left; }
  }
  return b;
}

/** Rotating stadium photo backdrop for the marketing hero. */
export function StadiumHeroBg() {
  const fetchPhotos = useServerFn(getHomeStadiumPhotos);
  const { data } = useQuery({ queryKey: ["home-stadium-photos"], queryFn: () => cachedPhotoData("marketing-home", () => fetchPhotos()), staleTime: PHOTO_CACHE_MS, gcTime: Infinity });
  const [order, setOrder] = useState<StadiumPhoto[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => { if (data?.photos.length) setOrder(shuffle(data.photos)); }, [data]);
  useEffect(() => { setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    if (!playing || order.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % order.length), 7000);
    return () => clearInterval(id);
  }, [playing, order.length]);
  // Preload the next photo so the fade never shows a blank frame.
  useEffect(() => { const n = order[(index + 1) % order.length]; if (n) { const image = new Image(); image.sizes = '100vw'; image.srcset = photoSrcSet(n.url) ?? ''; image.src = stadiumImageUrl(n.url); } }, [index, order]);

  const current = order[index];
  return (
    <>
      <div aria-hidden className="absolute inset-0 overflow-hidden bg-card">
        {order.map((p, i) => (
          <img key={p.url} src={i === index || i === (index + 1) % order.length ? stadiumImageUrl(p.url) : undefined} srcSet={i === index || i === (index + 1) % order.length ? photoSrcSet(p.url) : undefined} sizes="100vw" alt=""
            className={`absolute inset-0 size-full object-cover transition-opacity duration-1000 ${i === index ? "opacity-100" : "opacity-0"}`} />
        ))}
        <div className="absolute inset-0 bg-linear-to-b from-background/40 via-background/30 to-background" />
        <div className="absolute inset-0 bg-linear-to-r from-background/85 via-background/40 to-transparent" />
      </div>
      {current && (
        <div className="absolute bottom-3 right-4 z-10 flex items-center gap-2 text-[11px] text-muted-foreground">
          <a href={current.source} target="_blank" rel="noreferrer" className="max-w-[60vw] truncate hover:text-foreground">
            {current.venue} · {current.credit}{current.license ? ` · ${current.license}` : ""}
          </a>
          {order.length > 1 && (
            <button type="button" onClick={() => setPlaying((p) => !p)}
              className="rounded-full border border-border/60 bg-background/60 p-1.5 text-foreground backdrop-blur-sm">
              {playing ? <Pause className="size-3" /> : <Play className="size-3" />}
              <span className="sr-only">{playing ? "Pause stadium photos" : "Play stadium photos"}</span>
            </button>
          )}
        </div>
      )}
    </>
  );
}
