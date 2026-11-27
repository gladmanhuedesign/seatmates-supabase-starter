import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { findStadiumPhoto } from "./stadium-photo.server";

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
