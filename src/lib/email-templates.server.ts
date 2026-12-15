/**
 * Branded Rowbird emails. Every template returns { subject, html, text }: table-based HTML with
 * inline styles only (Gmail, Outlook, Apple Mail) plus a plain-text twin. All user-supplied text
 * is escaped here, and every link is absolute from the site origin.
 */

export type EmailContent = { subject: string; html: string; text: string };

/** A template's content before the shared layout wraps it. */
export type EmailBody = {
  subject: string;
  preheader: string;
  headline: string;
  /** Plain sentences; escaped. */
  paragraphs?: string[];
  /** Label/value rows shown in a details box; escaped. */
  details?: [string, string][];
  /** A quoted note from a person; escaped. */
  note?: { from: string; text: string } | null;
  button?: { label: string; path: string } | null;
  /** A small secondary link below the button. */
  secondary?: { label: string; path: string } | null;
  /** Extra small print above the footer (e.g. circle-contact opt-out). */
  smallPrint?: string[];
};

export const DEFAULT_ORIGIN = "https://rowbird.app";

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const abs = (origin: string, path: string) => (/^https?:\/\//.test(path) ? path : `${origin.replace(/\/$/, "")}${path.startsWith("/") ? "" : "/"}${path}`);

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const C = { page: "#f2f2f0", header: "#ffffff", card: "#ffffff", ink: "#121212", body: "#3a3a3a", muted: "#7a7a76", line: "#e6e6e2", green: "#33f5a0", button: "#161616", box: "#f7f7f5" };

/**
 * Wraps a template body in the shared layout.
 * `reason` is the "why you got this" line for notification emails.
 */
export function renderEmail(b: EmailBody, opts: { origin?: string | null; reason?: string | null } = {}): EmailContent {
  const origin = (opts.origin || DEFAULT_ORIGIN).replace(/\/$/, "");
  const e = escapeHtml;
  const p = (t: string) => `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:24px;color:${C.body};">${e(t)}</p>`;
  const details = b.details?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;background:${C.box};border-radius:10px;border-collapse:separate;"><tr><td style="padding:14px 16px;">${b.details
        .map(([k, v], i) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"${i ? ` style="border-top:1px solid ${C.line};"` : ""}><tr><td style="padding:8px 0;font-family:${FONT};font-size:13px;line-height:18px;color:${C.muted};width:96px;vertical-align:top;">${e(k)}</td><td style="padding:8px 0;font-family:${FONT};font-size:15px;line-height:20px;color:${C.ink};font-weight:600;vertical-align:top;">${e(v)}</td></tr></table>`)
        .join("")}</td></tr></table>`
    : "";
  const note = b.note?.text
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;"><tr><td style="border-left:3px solid ${C.green};padding:4px 0 4px 14px;font-family:${FONT};font-size:15px;line-height:22px;color:${C.body};"><span style="font-style:italic;">“${e(b.note.text)}”</span><br><span style="font-size:13px;color:${C.muted};">— ${e(b.note.from)}</span></td></tr></table>`
    : "";
  const button = b.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 8px;"><tr><td align="center" bgcolor="${C.button}" style="border-radius:10px;background:${C.button};"><a href="${e(abs(origin, b.button.path))}" target="_blank" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">${e(b.button.label)}</a></td></tr></table>`
    : "";
  const secondary = b.secondary
    ? `<p style="margin:10px 0 0;font-family:${FONT};font-size:14px;line-height:20px;color:${C.muted};"><a href="${e(abs(origin, b.secondary.path))}" target="_blank" style="color:${C.muted};text-decoration:underline;">${e(b.secondary.label)}</a></p>`
    : "";
  const small = [...(b.smallPrint ?? []), ...(opts.reason ? [opts.reason] : [])];
  const smallHtml = small.map((t) => `<p style="margin:0 0 8px;font-family:${FONT};font-size:12px;line-height:18px;color:${C.muted};">${e(t)}</p>`).join("");
  const link = (label: string, href: string) => `<a href="${e(href)}" target="_blank" style="color:${C.muted};text-decoration:underline;">${label}</a>`;
  const footerLinks = [
    link("Manage email settings", abs(origin, "/profile/settings")),
    link("Privacy", abs(origin, "/privacy")),
    link("Terms", abs(origin, "/terms")),
    link("privacy@rowbird.app", "mailto:privacy@rowbird.app"),
  ].join(" &nbsp;·&nbsp; ");

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${e(b.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${C.page};">${e(b.preheader)}${"&nbsp;&zwnj;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background:${C.page};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;width:100%;">
<tr><td bgcolor="${C.header}" style="background:${C.header};border-radius:14px 14px 0 0;border-bottom:1px solid ${C.line};padding:20px 28px;"><a href="${e(origin)}" target="_blank" style="text-decoration:none;"><img src="${e(abs(origin, "/brand/rowbird-logo-email.png"))}" width="124" height="28" alt="Rowbird" style="display:block;border:0;outline:none;width:124px;height:28px;color:${C.ink};font-family:${FONT};font-size:18px;font-weight:800;"></a></td></tr>
<tr><td bgcolor="${C.card}" style="background:${C.card};border-radius:0 0 14px 14px;padding:28px 28px 24px;">
<h1 style="margin:0 0 14px;font-family:${FONT};font-size:22px;line-height:28px;font-weight:800;color:${C.ink};">${e(b.headline)}</h1>
${(b.paragraphs ?? []).map(p).join("")}${details}${note}${button}${secondary}
</td></tr>
<tr><td style="padding:20px 8px 0;text-align:center;">
${smallHtml}
<p style="margin:8px 0 8px;font-family:${FONT};font-size:12px;line-height:18px;color:${C.muted};font-weight:600;">Rowbird · Season tickets, shared.</p>
<p style="margin:0;font-family:${FONT};font-size:12px;line-height:20px;color:${C.muted};">${footerLinks}</p>
</td></tr>
</table></td></tr></table></body></html>`;

  const lines: string[] = [b.headline, ""];
  for (const t of b.paragraphs ?? []) lines.push(t, "");
  if (b.details?.length) { for (const [k, v] of b.details) lines.push(`${k}: ${v}`); lines.push(""); }
  if (b.note?.text) lines.push(`"${b.note.text}" — ${b.note.from}`, "");
  if (b.button) lines.push(`${b.button.label}: ${abs(origin, b.button.path)}`, "");
  if (b.secondary) lines.push(`${b.secondary.label}: ${abs(origin, b.secondary.path)}`, "");
  for (const t of small) lines.push(t);
  if (small.length) lines.push("");
  lines.push("—", "Rowbird · Season tickets, shared.", `Manage email settings: ${abs(origin, "/profile/settings")}`, `Privacy: ${abs(origin, "/privacy")}`, `Terms: ${abs(origin, "/terms")}`, "privacy@rowbird.app");
  return { subject: b.subject, html, text: lines.join("\n") };
}

/** "You're getting this because you're in Hockeytown Crew on Rowbird." */
export const groupReason = (groupName?: string | null) =>
  groupName ? `You're getting this because you're in ${groupName} on Rowbird.` : "You're getting this because you're in a Rowbird group.";

// ---------- Shared bits ----------

export type GameInfo = { team: string; opponent: string; startsAt: string | null; venue?: string | null; timeZone?: string };

export function gameWhen(startsAt: string | null, timeZone = "America/New_York") {
  if (!startsAt) return "Date to be announced";
  return new Date(startsAt).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" });
}
export const money = (cents: number) => (cents > 0 ? `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}` : "Free");
const matchup = (g: GameInfo) => `${g.team} vs ${g.opponent}`;
const gameRows = (g: GameInfo, seat?: string | null): [string, string][] => [
  ["Game", matchup(g)],
  ["When", gameWhen(g.startsAt, g.timeZone)],
  ...(g.venue ? ([["Venue", g.venue]] as [string, string][]) : []),
  ...(seat ? ([["Seats", seat]] as [string, string][]) : []),
];

// ---------- Offers ----------

type OfferArgs = { holder: string; game: GameInfo; seatLine: string; priceCents: number; note?: string | null };

function offerBody(a: OfferArgs): Pick<EmailBody, "subject" | "preheader" | "headline" | "details" | "note"> {
  return {
    subject: `${a.holder} offered you a ${a.game.team} game`,
    preheader: `${matchup(a.game)} · ${gameWhen(a.game.startsAt, a.game.timeZone)} · ${money(a.priceCents)}`,
    headline: `${a.holder} offered you a game`,
    details: [...gameRows(a.game, a.seatLine), ["Price", money(a.priceCents)]],
    note: a.note ? { from: a.holder, text: a.note } : null,
  };
}

/** A circle contact without an account; links go to their personal claim page. */
export function offerToContactEmail(a: OfferArgs & { firstName?: string | null; claimPath: string }): EmailBody {
  return {
    ...offerBody(a),
    paragraphs: [`Hi ${a.firstName || "there"}, ${a.holder} can't make this one and thought of you first.`],
    button: { label: "See the offer", path: a.claimPath },
    secondary: { label: "Not interested? Pass on it", path: a.claimPath },
    smallPrint: [
      `You got this because ${a.holder} added you to their circle on Rowbird. Don't want to hear about games again? Reply to this email or write to privacy@rowbird.app and we'll stop.`,
    ],
  };
}

/** A member or friend with an account; links go to the offer in the app. */
export function offerToMemberEmail(a: OfferArgs & { offerPath: string }): EmailBody {
  return { ...offerBody(a), paragraphs: [`${a.holder} can't make this game and is offering the seats to you.`], button: { label: "See the offer", path: a.offerPath } };
}

// ---------- Handoffs ----------

type HandoffArgs = { game: GameInfo; seatLine: string; offerPath: string };

export function handoffWonEmail(a: HandoffArgs & { amountCents: number; payWithinHours?: number | null; seller: string }): EmailBody {
  const paid = a.amountCents > 0;
  return {
    subject: `You got the ${a.game.team} game vs ${a.game.opponent}`,
    preheader: paid ? `Pay ${a.seller} ${money(a.amountCents)} within ${a.payWithinHours ?? 4} hours to lock it in.` : "It's yours. Your tickets are on the way.",
    headline: "You got the game!",
    paragraphs: [paid ? `Pay ${a.seller} within ${a.payWithinHours ?? 4} hours to keep it. After that, the game goes back to the group.` : `${a.seller} is sending the tickets your way. Nothing to pay.`],
    details: [...gameRows(a.game, a.seatLine), ["Amount", money(a.amountCents)]],
    button: { label: paid ? "Pay now" : "View your game", path: a.offerPath },
  };
}

export function handoffMarkedPaidEmail(a: HandoffArgs & { buyer: string; amountCents: number; app?: string | null }): EmailBody {
  return {
    subject: `${a.buyer} says they paid for ${a.game.opponent}`,
    preheader: `Check that ${money(a.amountCents)} arrived, then confirm.`,
    headline: "Please confirm the payment",
    paragraphs: [`${a.buyer} marked ${money(a.amountCents)} as sent${a.app ? ` with ${a.app}` : ""}. Check that it arrived, then confirm so the tickets can be transferred.`],
    details: gameRows(a.game, a.seatLine),
    button: { label: "Confirm payment", path: a.offerPath },
  };
}

export function handoffPaymentConfirmedEmail(a: HandoffArgs & { buyer: string; transferEmail?: string | null }): EmailBody {
  return {
    subject: `Transfer the ${a.game.opponent} tickets to ${a.buyer}`,
    preheader: a.transferEmail ? `Send them to ${a.transferEmail} in Ticketmaster.` : "Payment is confirmed. Time to send the tickets.",
    headline: "Payment confirmed. Send the tickets",
    paragraphs: ["Transfer these seats in Ticketmaster, then mark them as sent in Rowbird."],
    details: [...gameRows(a.game, a.seatLine), ["Send to", a.transferEmail || `${a.buyer}'s Ticketmaster email`]],
    button: { label: "Mark tickets sent", path: a.offerPath },
  };
}

export function handoffTicketsSentEmail(a: HandoffArgs & { sender: string }): EmailBody {
  return {
    subject: `Your ${a.game.opponent} tickets are on the way`,
    preheader: "Accept them in Ticketmaster, then let Rowbird know.",
    headline: "Your tickets were sent",
    paragraphs: [`${a.sender} transferred the tickets. Accept them in Ticketmaster (check your email from Ticketmaster), then confirm in Rowbird.`],
    details: gameRows(a.game, a.seatLine),
    button: { label: "I accepted the tickets", path: a.offerPath },
  };
}

export function handoffLapsedEmail(a: HandoffArgs): EmailBody {
  return {
    subject: `The ${a.game.opponent} game went back to the group`,
    preheader: "The payment window ended before payment came through.",
    headline: "Your award lapsed",
    paragraphs: ["The payment window ended, so this game is open to the group again. If you still want it, you can claim it again."],
    details: gameRows(a.game, a.seatLine),
    button: { label: "See the offer", path: a.offerPath },
  };
}

// ---------- Trades ----------

type TradeArgs = { other: string; youGive: string[]; youGet: string[]; cashCents?: number; cashFromYou?: boolean; tradePath: string };
const tradeRows = (a: TradeArgs): [string, string][] => [
  ["You give", a.youGive.length ? a.youGive.join(", ") : "Nothing"],
  ["You get", a.youGet.length ? a.youGet.join(", ") : "Nothing"],
  ...(a.cashCents ? ([["Cash", `${money(a.cashCents)} ${a.cashFromYou ? "from you" : "to you"}`]] as [string, string][]) : []),
];

export function tradeProposedEmail(a: TradeArgs): EmailBody {
  return { subject: `${a.other} proposed a trade`, preheader: `${a.youGet.length} for ${a.youGive.length}. Accept, decline or counter.`, headline: `${a.other} wants to trade`, paragraphs: ["Here's what they're proposing."], details: tradeRows(a), button: { label: "Review the trade", path: a.tradePath } };
}
export function tradeAcceptedEmail(a: TradeArgs): EmailBody {
  return { subject: `${a.other} accepted your trade`, preheader: "Seats are reserved. Swap tickets, then confirm.", headline: "Your trade was accepted", paragraphs: ["The seats are reserved. Exchange the tickets (and any cash), then both of you confirm to finish the trade."], details: tradeRows(a), button: { label: "Open the trade", path: a.tradePath } };
}
export function tradeDeclinedEmail(a: TradeArgs): EmailBody {
  return { subject: `${a.other} declined your trade`, preheader: "Nothing changed hands. You can propose another.", headline: "Your trade was declined", paragraphs: ["No seats moved. You can try a different offer anytime."], details: tradeRows(a), button: { label: "See the trade", path: a.tradePath } };
}
export function tradeCounteredEmail(a: TradeArgs): EmailBody {
  return { subject: `${a.other} countered your trade`, preheader: "New terms to review.", headline: "You got a counter-offer", paragraphs: [`${a.other} sent back new terms.`], details: tradeRows(a), button: { label: "Review the counter", path: a.tradePath } };
}

// ---------- Group ----------

export function groupInviteEmail(a: { inviter: string; groupName: string; team: string; joinPath: string }): EmailBody {
  return { subject: `${a.inviter} invited you to ${a.groupName} on Rowbird`, preheader: `Share ${a.team} season tickets with ${a.groupName}.`, headline: `You're invited to ${a.groupName}`, paragraphs: [`${a.inviter} wants you in their ${a.team} season-ticket group. Rowbird splits the games fairly and keeps trades and payments in one place.`], button: { label: "Join the group", path: a.joinPath } };
}

export function draftScheduledEmail(a: { groupName: string; startsAt: string; rescheduled?: boolean; draftPath: string; timeZone?: string }): EmailBody {
  const when = gameWhen(a.startsAt, a.timeZone);
  return { subject: `${a.groupName} live draft ${a.rescheduled ? "moved to" : "is set for"} ${when}`, preheader: "Add it to your calendar so you don't miss your picks.", headline: a.rescheduled ? "Live draft rescheduled" : "Live draft scheduled", paragraphs: [`${a.groupName}'s draft ${a.rescheduled ? "now starts" : "starts"} ${when}. Add it to your calendar with the link below.`], details: [["When", when]], button: { label: "Open the draft room", path: a.draftPath }, secondary: { label: "Add to calendar: draft link", path: a.draftPath } };
}

export function draftSoonEmail(a: { groupName: string; startsAt: string; draftPath: string; timeZone?: string }): EmailBody {
  return { subject: `${a.groupName} draft starts soon`, preheader: `Starts ${gameWhen(a.startsAt, a.timeZone)}. Star the games you want.`, headline: "Your draft starts soon", paragraphs: ["Star the games you want now. If your pick clock runs out, Rowbird picks from your stars."], details: [["Starts", gameWhen(a.startsAt, a.timeZone)]], button: { label: "Enter the draft room", path: a.draftPath } };
}

export function gameSoonEmail(a: { game: GameInfo; seatLine: string; gamePath: string }): EmailBody {
  return { subject: `Your ${a.game.team} game is in 2 days`, preheader: `${matchup(a.game)} · ${a.seatLine}`, headline: "Your game is in 2 days", paragraphs: ["Make sure the tickets are in your Ticketmaster account. Can't go after all? Offer it to someone else."], details: gameRows(a.game, a.seatLine), button: { label: "View the game", path: a.gamePath } };
}

// ---------- Waitlist ----------

export function waitlistApprovedEmail(a: { firstName?: string | null; signupPath: string }): EmailBody {
  return { subject: "You're in. Your Rowbird spot is ready.", preheader: "Finish signing up to start your group.", headline: "You're in. Your Rowbird spot is ready.", paragraphs: [`Hi ${a.firstName || "there"}, you're off the waitlist. This link is just for you and finishes setting up your account.`], button: { label: "Finish signing up", path: a.signupPath } };
}

// ---------- Guides ----------

export function guideTemplateEmail(a: { sheetUrl?: string | null; downloadPath: string }): EmailBody {
  return {
    subject: "Your season-ticket draft template",
    preheader: "Your free season-ticket draft spreadsheet is ready.",
    headline: "Your draft template is ready",
    paragraphs: ["Make a copy for your group, add your members and schedule, and you'll be ready for draft night. The Excel download is always available too."],
    button: a.sheetUrl ? { label: "Make a copy in Google Sheets", path: a.sheetUrl } : null,
    secondary: { label: "Or download it for Excel", path: a.downloadPath },
    smallPrint: ["You requested this template from Rowbird's free season-ticket draft guide."],
  };
}

// ---------- Fallback ----------

export function genericEmail(a: { title: string; body?: string | null; link?: string | null }): EmailBody {
  return { subject: a.title, preheader: a.body || a.title, headline: a.title, paragraphs: a.body ? [a.body] : [], button: { label: "Open Rowbird", path: a.link || "/home" } };
}

// Business waitlist confirmations contain no promotional content.
export function businessConfirmationEmail(name: string): EmailBody {
  return { subject: "You're on the Rowbird for Business waitlist", preheader: 'Thanks for your early-access request.', headline: 'Thanks for joining the business waitlist.', paragraphs: [`Hi ${name},`, "We've received your request. We'll be in touch about early access as we open Rowbird for Business."] };
}
export function businessLeadOwnerEmail(lead: { name: string; email: string; company: string; role: string; teams_seats: string; people_count: string; audience: string; notes: string }): EmailBody {
  return { subject: 'New Rowbird for Business lead', preheader: 'A company joined the business waitlist.', headline: 'A new business early-access request', details: [['Name', lead.name], ['Work email', lead.email], ['Company', lead.company], ['Role', lead.role || 'Not specified'], ['Teams and seats', lead.teams_seats], ['People', lead.people_count], ['Audience', lead.audience]], paragraphs: lead.notes ? [lead.notes] : [], button: { label: 'Review business leads', path: '/admin' } };
}
