import { createMiddleware } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth as authenticate } from "@/integrations/supabase/auth-middleware";
import { EMULATION_HEADER } from "./emulation-state";
import { assertEmulationAllowed } from "./emulation-rules";

function identityMiddleware(readOnlyCall: boolean) {
  return createMiddleware({ type: "function" }).middleware([authenticate]).server(async ({ context, next }) => {
    const target = getRequestHeader(EMULATION_HEADER);
    if (!target) return next({ context: { userId: context.userId, emulating: false } });
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target)) throw new Error("Invalid emulation user");
    const { data: role, error } = await context.supabase.from("user_roles").select("role")
      .eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    // The actual bearer identity, never the requested identity, authorizes emulation.
    if (error || role?.role !== "admin") assertEmulationAllowed(false, false, readOnlyCall);
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await db.from("profiles").select("id").eq("id", target).maybeSingle();
    assertEmulationAllowed(true, !!profile, readOnlyCall);
    return next({ context: { userId: target, emulating: true } });
  });
}

// Mutations and privileged operations refuse emulation unless explicitly classified as reads.
export const requireSupabaseAuth = identityMiddleware(false);
export const requireEmulationReadAuth = identityMiddleware(true);