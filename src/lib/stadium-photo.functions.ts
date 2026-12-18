import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireEmulationReadAuth } from "@/lib/emulation-auth";
import { findStadiumInteriorPhoto, findStadiumPhoto } from "./stadium-photo.server";

export const getStadiumPhoto = createServerFn({ method: "POST" })
  .middleware([requireEmulationReadAuth])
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
  .middleware([requireEmulationReadAuth])
  .inputValidator((d) => z.object({ teamName: z.string().min(1).max(100) }).parse(d))
  .handler(async ({ data, context }) => {
    try {
      const { data: teams } = await context.supabase.from('teams').select('league_id').eq('name', data.teamName).limit(1);
      return { photo: await findStadiumInteriorPhoto(data.teamName, teams?.[0]?.league_id) };
    } catch (e) {
      console.error("stadium interior lookup failed", e);
      return { photo: null };
    }
  });

/** Public: stadium photos for the marketing home hero, cached in memory for a day. */
export const getHomeStadiumPhotos = createServerFn({ method: "GET" }).handler(async () => {
  const { loadHomeStadiumPhotos } = await import("./home-stadium-photos.server");
  return { photos: await loadHomeStadiumPhotos() };
});
