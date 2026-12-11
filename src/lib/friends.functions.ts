import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Circle Friends call SECURITY DEFINER RPCs with the user's own session (shared with the native app);
// see AGENTS.md for why this differs from the admin-client pattern.

/** Links circle contacts to the signed-in user by verified email/phone. Never throws. */
export const linkMyContacts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      const { data: linked, error } = await context.supabase.rpc("friend_link_contacts");
      if (error) throw error;
      const { data: isFriend } = await context.supabase.rpc("friend_is_linked");
      return { linked: linked ?? 0, isFriend: !!isFriend };
    } catch (e) {
      console.error("friend_link_contacts failed", e);
      return { linked: 0, isFriend: false };
    }
  });

const tokenInput = z.object({ token: z.string().regex(/^[a-f0-9]{48}$/) });

/** Public: the contact's own name and address for a claim link, so sign-in can lock it. */
export const getClaimSignup = createServerFn({ method: "POST" })
  .inputValidator((d) => tokenInput.parse(d))
  .handler(async ({ data }) => {
    const { loadClaimSignup } = await import("./contact-claims.server");
    return loadClaimSignup(data.token);
  });

/** Signed in: whether this claim link's contact is linked to the viewer. */
export const getClaimViewer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => tokenInput.parse(d))
  .handler(async ({ data, context }) => {
    const { loadClaimViewer } = await import("./contact-claims.server");
    return loadClaimViewer(data.token, context.userId);
  });
