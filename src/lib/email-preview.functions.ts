import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/lib/emulation-auth";

export type EmailPreview = { id: string; group: string; name: string; subject: string; html: string; text: string };

async function assertAdmin(userId: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: role } = await db.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!role) throw new Error("You don't have permission to do that");
  return db;
}

/** Site-admin only: every email template rendered with sample data. Nothing is sent. */
export const listEmailPreviews = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EmailPreview[]> => {
    await assertAdmin(context.userId);
    return buildPreviews();
  });

/** Site-admin only: sends one sample template to the signed-in admin's own address. */
export const sendTestEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().min(1).max(60) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertAdmin(context.userId);
    const preview = (await buildPreviews()).find((p) => p.id === data.id);
    if (!preview) throw new Error("Unknown template");
    const { data: u } = await db.auth.admin.getUserById(context.userId);
    const to = u.user?.email;
    if (!to) throw new Error("Your account has no email address");
    const { sendEmail } = await import("./email.server");
    const sent = await sendEmail({ to, subject: `[Test] ${preview.subject}`, html: preview.html, text: preview.text, label: `test-${preview.id}` });
    return { sent, to };
  });

async function buildPreviews(): Promise<EmailPreview[]> {
    const { requestOrigin } = await import("./origin.server");
    const t = await import("./email-templates.server");
    const origin = requestOrigin() ?? t.DEFAULT_ORIGIN;
    const game = { team: "Detroit Red Wings", opponent: "Toronto Maple Leafs", startsAt: "2026-12-22T00:00:00Z", venue: "Little Caesars Arena", timeZone: "America/Detroit" };
    const seat = "Sec 112 · Row 8 · Seats 3, 4 · Parking pass";
    const reason = t.groupReason("Hockeytown Crew");
    const offer = { holder: "Mike Kowalski", game, seatLine: seat, priceCents: 15000, note: "Leafs game, should be a good one. Parking is right by the Woodward entrance." };
    const trade = { other: "Sarah Nguyen", youGive: ["vs Boston Bruins · Jan 9"], youGet: ["vs New York Rangers · Dec 11", "vs Florida Panthers · Dec 30"], cashCents: 4000, cashFromYou: true, tradePath: "/g/demo/trades/demo" };
    const h = { game, seatLine: seat, offerPath: "/offer/demo" };
    const list: [string, string, string, Parameters<typeof t.renderEmail>[0], string | null][] = [
      ["offer-contact", "Offers", "Offered to you (circle contact)", t.offerToContactEmail({ ...offer, firstName: "Jen", claimPath: "/claim/demo" }), null],
      ["offer-member", "Offers", "Offered to you (member)", t.offerToMemberEmail({ ...offer, offerPath: "/offer/demo" }), reason],
      ["handoff-won", "Handoffs", "You won the game", t.handoffWonEmail({ ...h, amountCents: 15000, payWithinHours: 4, seller: "Mike Kowalski" }), reason],
      ["handoff-paid", "Handoffs", "Buyer marked it paid", t.handoffMarkedPaidEmail({ ...h, buyer: "Jen Park", amountCents: 15000, app: "venmo" }), reason],
      ["handoff-confirmed", "Handoffs", "Payment confirmed", t.handoffPaymentConfirmedEmail({ ...h, buyer: "Jen Park", transferEmail: "jen.park@example.com" }), reason],
      ["handoff-sent", "Handoffs", "Tickets sent", t.handoffTicketsSentEmail({ ...h, sender: "Mike Kowalski" }), reason],
      ["handoff-lapsed", "Handoffs", "Award lapsed", t.handoffLapsedEmail(h), reason],
      ["trade-proposed", "Trades", "Trade proposed", t.tradeProposedEmail(trade), reason],
      ["trade-accepted", "Trades", "Trade accepted", t.tradeAcceptedEmail(trade), reason],
      ["trade-declined", "Trades", "Trade declined", t.tradeDeclinedEmail(trade), reason],
      ["trade-countered", "Trades", "Trade countered", t.tradeCounteredEmail(trade), reason],
      ["group-invite", "Group", "Invited to a group", t.groupInviteEmail({ inviter: "Dan Corcoran", groupName: "Hockeytown Crew", team: "Detroit Red Wings", joinPath: "/auth?invite=demo" }), null],
      ["draft-scheduled", "Group", "Draft scheduled", t.draftScheduledEmail({ groupName: "Hockeytown Crew", startsAt: "2026-12-10T00:30:00Z", draftPath: "/g/demo/draft", timeZone: "America/Detroit" }), reason],
      ["draft-rescheduled", "Group", "Draft rescheduled", t.draftScheduledEmail({ groupName: "Hockeytown Crew", startsAt: "2026-12-11T00:30:00Z", rescheduled: true, draftPath: "/g/demo/draft", timeZone: "America/Detroit" }), reason],
      ["draft-soon", "Group", "Draft starting soon", t.draftSoonEmail({ groupName: "Hockeytown Crew", startsAt: "2026-12-10T00:30:00Z", draftPath: "/g/demo/draft", timeZone: "America/Detroit" }), reason],
      ["game-soon", "Group", "Your game is in 2 days", t.gameSoonEmail({ game, seatLine: seat, gamePath: "/g/demo" }), reason],
      ["waitlist", "Account", "Waitlist approved", t.waitlistApprovedEmail({ firstName: "Jen", signupPath: "/auth?approved=demo" }), null],
      ["guide-template", "Guides", "Season-ticket draft template", t.guideTemplateEmail({ sheetUrl: "https://docs.google.com/spreadsheets/d/demo/copy", downloadPath: "/downloads/rowbird-season-ticket-draft-template.xlsx" }), null],
      ["generic", "Other", "Any other notification", t.genericEmail({ title: "Your dues payment was recorded", body: "$250.00 marked as received.", link: "/home" }), reason],
    ];
    return list.map(([id, group, name, body, why]) => ({ id, group, name, ...t.renderEmail(body, { origin, reason: why }) }));
}
