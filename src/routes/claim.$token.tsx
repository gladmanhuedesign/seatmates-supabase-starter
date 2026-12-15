import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { friendStepText } from "@/components/friend-payment-panel";
import { MarketingShell } from "@/components/marketing-shell";
import { LegalLinks } from "@/components/legal-links";
import { Button } from "@/components/ui/button";
import { answerContactClaim, getContactClaim } from "@/lib/contact-claims.functions";
import { getClaimViewer } from "@/lib/friends.functions";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, formatMoneySafe, gameDate, gameTime } from "@/lib/format";

export const Route = createFileRoute("/claim/$token")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "A game for you — Rowbird" },
      { name: "description", content: "A friend offered you a game." },
      { property: "og:title", content: "A game for you — Rowbird" },
      { property: "og:description", content: "A friend offered you a game." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClaimPage,
});

function ClaimPage() {
  const { token } = Route.useParams();
  const qc = useQueryClient();
  const load = useServerFn(getContactClaim);
  const answer = useServerFn(answerContactClaim);
  const { data, isPending, isError } = useQuery({
    queryKey: ["contact-claim", token],
    queryFn: () => load({ data: { token } }),
    retry: false,
  });
  const [busy, setBusy] = useState(false);
  const loadViewer = useServerFn(getClaimViewer);
  const session = useQuery({ queryKey: ["claim-session"], queryFn: async () => (await supabase.auth.getSession()).data.session?.user.id ?? null });
  const viewer = useQuery({ queryKey: ["claim-viewer", token, session.data], enabled: !!session.data, queryFn: () => loadViewer({ data: { token } }), retry: false });

  async function respond(a: "claim" | "pass") {
    setBusy(true);
    try {
      await answer({ data: { token, answer: a } });
      await qc.invalidateQueries({ queryKey: ["contact-claim", token] });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <MarketingShell plain>
      <section className="mx-auto max-w-lg px-5 py-14">
        {isPending ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : isError || !data ? (
          <>
            <h1 className="font-display text-3xl font-extrabold">This link isn't valid</h1>
            <p className="mt-3 text-muted-foreground">Ask the friend who sent it for a new one.</p>
          </>
        ) : (
          <>
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary">Hi {data.firstName}</p>
            <h1 className="mt-2 font-display text-4xl font-extrabold leading-tight">{data.holder} offered you a game</h1>
            {data.groupName && <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-primary">From {data.groupName}</p>}
            <div className="mt-2 flex min-w-0 items-center gap-2">
              {data.holderAvatarUrl ? (
                <img src={data.holderAvatarUrl} alt="" width={28} height={28} className="size-7 shrink-0 rounded-full object-cover" />
              ) : (
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-bold">{data.holderFullName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
              )}
              <span className="min-w-0 truncate text-sm text-muted-foreground">Offered by <span className="font-semibold text-foreground">{data.holderFullName}</span></span>
            </div>
            <div className="mt-6 rounded-xl border bg-card p-5">
              <p className="font-display text-xl font-bold">
                {data.team ? `${data.team} vs ${data.opponent ?? "TBD"}` : `vs ${data.opponent ?? "TBD"}`}
              </p>
              {data.startsAt && <p className="mt-1 text-muted-foreground">{gameDate(data.startsAt)} · {gameTime(data.startsAt)}</p>}
              <p className="mt-3 text-sm">
                {data.seatLine} · {data.seats.length} seat{data.seats.length === 1 ? "" : "s"} · {data.priceCents > 0 ? formatMoneySafe(data.priceCents) : "Free"}
              </p>
              {data.note && <p className="mt-2 text-sm text-muted-foreground">“{data.note}”</p>}
            </div>

            {data.handoff ? (
              <div className="mt-6 space-y-2 rounded-lg bg-success/10 p-4 text-sm"><p className="font-semibold">{friendStepText(data.handoff.status, data.holderFullName)}</p>{data.handoff.pay_deadline && <p>Pay by {new Date(data.handoff.pay_deadline).toLocaleString()}</p>}{Object.entries(data.handoff.payment_handles ?? {}).filter(([,v]) => v).map(([app,handle]) => <p key={app}>{app}: {handle}</p>)}<p>The holder records payment and ticket delivery for you.</p></div>
            ) : data.answer === "claim" ? (
              <p className="mt-6 rounded-lg bg-success/10 p-4 text-sm">You're in line for it. {data.holder} has your contact details and will reach out to sort out payment and tickets.</p>
            ) : data.answer === "pass" ? (
              <p className="mt-6 rounded-lg bg-secondary p-4 text-sm">You passed on this one. Thanks for letting {data.holder} know.</p>
            ) : !data.open ? (
              <p className="mt-6 rounded-lg bg-secondary p-4 text-sm">Sorry, this game isn't available anymore.</p>
            ) : (
              <>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <Button className="h-12" disabled={busy} onClick={() => respond("claim")}>I'll take it</Button>
                  <Button className="h-12" variant="outline" disabled={busy} onClick={() => respond("pass")}>Pass</Button>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">If you take it, we'll share your name and contact details with {data.holder} so you can sort out payment and tickets.</p>
              </>
            )}

            <div className="mt-10 rounded-xl border border-dashed p-5">
              {viewer.data ? (
                <p className="font-semibold">You're signed in as {viewer.data.name}.</p>
              ) : (
                <>
                  <p className="font-semibold">Keep track of your games. Sign in with a one-time code.</p>
                  <p className="mt-1 text-sm text-muted-foreground">You don't need an account to claim this game.</p>
                  <Button asChild variant="secondary" className="mt-3"><Link to="/auth" search={{ claim: token }}>Sign in with a code</Link></Button>
                </>
              )}
            </div>
          </>
        )}
        <LegalLinks />
      </section>
    </MarketingShell>
  );
}
