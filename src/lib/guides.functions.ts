import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/lib/emulation-auth";
import { GUIDE_TEMPLATE_DOWNLOAD_PATH, GUIDE_TEMPLATE_SHEET_URL } from "@/content/guides";
import { guideTemplateRequestSchema, type GuideTemplateRequestRow } from "@/lib/guide-requests";

export type GuideTemplateRequestResult = { status: "sent" | "already" | "unavailable" };

export const requestGuideTemplate = createServerFn({ method: "POST" })
  .inputValidator((input) => guideTemplateRequestSchema.parse(input))
  .handler(async ({ data }): Promise<GuideTemplateRequestResult> => {
    // Obvious bots receive the same usable outcome without storing an address or sending email.
    if (data.website?.trim()) return { status: "unavailable" };
    try {
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const { data: requestId, error } = await db.rpc("request_guide_template", {
        p_email: data.email,
        p_team: data.team || "",
        p_wants_updates: data.wants_updates,
        p_source: data.source,
      });
      if (error) throw error;
      if (!requestId) return { status: "already" };

      const [{ sendEmail }, { renderEmail, guideTemplateEmail }, { requestOrigin }] = await Promise.all([
        import("./email.server"),
        import("./email-templates.server"),
        import("./origin.server"),
      ]);
      const content = renderEmail(
        guideTemplateEmail({ sheetUrl: GUIDE_TEMPLATE_SHEET_URL || null, downloadPath: GUIDE_TEMPLATE_DOWNLOAD_PATH }),
        { origin: requestOrigin() ?? "https://rowbird.app" },
      );
      const sent = await sendEmail({
        to: data.email,
        label: "guide-draft-template",
        idempotencyKey: `guide-template-${requestId}`,
        ...content,
      });
      return { status: sent ? "sent" : "unavailable" };
    } catch (error) {
      console.error("[guides] template request failed", error instanceof Error ? error.message : "unknown error");
      return { status: "unavailable" };
    }
  });

export const listGuideTemplateRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<GuideTemplateRequestRow[]> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("You don't have permission to do that");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data, error } = await db
      .from("guide_template_requests")
      .select("id, email, team, wants_updates, source, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error("Couldn't load template requests");
    return (data ?? []).map((row) => ({
      id: row.id,
      email: row.email,
      team: row.team,
      wantsUpdates: row.wants_updates,
      source: row.source,
      createdAt: row.created_at,
    }));
  });
