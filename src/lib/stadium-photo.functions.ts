import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { findStadiumInteriorPhoto, findStadiumPhoto, type StadiumPhoto } from "./stadium-photo.server";

export const getStadiumPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ teamName: z.string().min(1).max(100) }).parse(d))
  .handler(async ({ data }) => {
    try {
      return { photo: await findStadiumPhoto(data.teamName) };
    } catch (e) {
      console.error("stadium photo lookup failed", e);
      return { photo: null };
    }
  });

export const getStadiumInteriorPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ teamName: z.string().min(1).max(100) }).parse(d))
  .handler(async ({ data }) => {
    try {
      return { photo: await findStadiumInteriorPhoto(data.teamName) };
    } catch (e) {
      console.error("stadium interior lookup failed", e);
      return { photo: null };
    }
  });

const HOME_TEAMS = [
  "Chicago Cubs", "Boston Red Sox", "San Francisco Giants", "Pittsburgh Pirates",
  "Detroit Tigers", "Los Angeles Dodgers", "Detroit Red Wings", "Montreal Canadiens",
  "Seattle Kraken", "Golden State Warriors", "Detroit Pistons", "Denver Nuggets",
];
let homeCache: { at: number; photos: StadiumPhoto[] } | null = null;

/** Public: stadium photos for the marketing home hero, cached in memory for a day. */
export const getHomeStadiumPhotos = createServerFn({ method: "GET" }).handler(async () => {
  if (homeCache && Date.now() - homeCache.at < 86_400_000) return { photos: homeCache.photos };
  const found = await Promise.all(HOME_TEAMS.map((t) => findStadiumPhoto(t).catch(() => null)));
  const photos = found.filter((p): p is StadiumPhoto => !!p);
  if (photos.length) homeCache = { at: Date.now(), photos };
  return { photos };
});
