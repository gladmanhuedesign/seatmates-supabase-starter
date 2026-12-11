import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { joinGroup, previewInvite } from "@/lib/groups.functions";
import { Logo } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { errMsg } from "@/lib/format";
import { LegalLinks } from "@/components/legal-links";

export const Route = createFileRoute("/join/$code")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "You're invited — Rowbird" },
      { name: "description", content: "Join your group's season tickets on Rowbird." },
      { property: "og:title", content: "You're invited — Rowbird" },
      { property: "og:description", content: "Join your group's season tickets on Rowbird." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JoinPage,
});

function JoinPage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const join = useServerFn(joinGroup);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const invite = useQuery({ queryKey: ["invite", code], queryFn: () => previewInvite({ data: { code } }) });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);

  async function onJoin() {
    setBusy(true);
    try {
      const { id } = await join({ data: { code } });
      navigate({ to: "/g/$groupId", params: { groupId: id } });
    } catch (e) {
      toast.error(errMsg(e));
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-5">
      <div className="w-full max-w-sm">
        <Logo className="mb-8" />
        {invite.isLoading ? (
          <p className="text-muted-foreground">Loading invite…</p>
        ) : !invite.data ? (
          <>
            <h1 className="font-display text-3xl font-extrabold">This invite isn't valid</h1>
            <p className="mt-2 text-muted-foreground">Ask whoever sent it for a new link.</p>
          </>
        ) : invite.data.retired ? (
          <>
            <h1 className="font-display text-3xl font-extrabold">This link isn't used anymore</h1>
            <p className="mt-2 text-muted-foreground">Ask someone in the group to add you to their circle.</p>
          </>
        ) : (
          <>
            <p className="text-sm font-bold uppercase tracking-widest text-accent">You're invited</p>
            <h1 className="mt-1 font-display text-4xl font-extrabold leading-none">{invite.data.name}</h1>
            <p className="mt-3 text-muted-foreground">
              {invite.data.team ? `${invite.data.team} · ` : ""}
              {invite.data.season} season ·{" "}
              as a member who shares the seats
            </p>
            <div className="mt-6">
              {signedIn === false ? (
                <Button asChild className="h-12 w-full text-base">
                  <Link to="/auth" search={{ redirect: `/join/${code}` }}>Sign in to join</Link>
                </Button>
              ) : null}
              {signedIn === false ? (
                <p className="mt-3 text-center text-sm text-muted-foreground">No account? Use the personal invite link your group admin sent you, or <Link to="/waitlist" className="text-primary underline">join the waitlist</Link>.</p>
              ) : (
                <Button className="h-12 w-full text-base" onClick={onJoin} disabled={busy || signedIn === null}>
                  {busy ? "Joining…" : "Join group"}
                </Button>
              )}
            </div>
          </>
        )}
        <LegalLinks />
      </div>
    </div>
  );
}
