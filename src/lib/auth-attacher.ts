import { createMiddleware } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { EMULATION_HEADER, getEmulatedUser } from "./emulation-state";

// Sends the signed-in user's access token with every server function call;
// requireSupabaseAuth validates it on the server.
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const user = getEmulatedUser();
  return next({ headers: token ? { Authorization: `Bearer ${token}`, ...(user ? { [EMULATION_HEADER]: user.id } : {}) } : {} });
});
