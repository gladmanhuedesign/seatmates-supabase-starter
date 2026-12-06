import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { MarketingShell, marketingHead } from "@/components/marketing-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WaitlistTeamPicker } from "@/components/waitlist-team-picker";
import { LegalAgreement } from "@/components/legal-links";
import { joinWaitlist, listWaitlistTeams } from "@/lib/waitlist.functions";
import { OTHER_TEAM, waitlistEntrySchema, type WaitlistEntry } from "@/lib/waitlist-entry";

const teamsQuery = queryOptions({ queryKey: ["waitlist-teams"], queryFn: () => listWaitlistTeams(), staleTime: 60 * 60 * 1000 });

export const Route = createFileRoute("/waitlist")({
  staticData: { sitemap: true },
  validateSearch: (search): { source?: string } => {
    const value = search["source"];
    const source = typeof value === "string" && /^guide:[a-z0-9-]+$/.test(value) && value.length <= 100 ? value : undefined;
    return source ? { source } : {};
  },
  head: () => marketingHead("/waitlist", "Join the Rowbird waitlist · Season ticket sharing app", "Tell us your team and how many people share your season tickets. We're letting groups in a few at a time."),
  loader: ({ context }) => context.queryClient.ensureQueryData(teamsQuery),
  component: Waitlist,
  errorComponent: () => <MarketingShell><p className="mx-auto max-w-md px-5 py-20 text-center text-muted-foreground">The waitlist couldn't load. Refresh to try again.</p></MarketingShell>,
});

function Waitlist() {
  const { source } = Route.useSearch();
  const { data: teams } = useSuspenseQuery(teamsQuery);
  const join = useServerFn(joinWaitlist);
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", team_id: "", group_size: "4", custom_team: "", custom_league: "" });
  const other = form.team_id === OTHER_TEAM;
  const mut = useMutation({
    mutationFn: (d: WaitlistEntry) => join({ data: d }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong"),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = waitlistEntrySchema.safeParse({
      first_name: form.first_name,
      last_name: form.last_name,
      email: form.email,
      team_id: other ? null : (form.team_id || null),
      custom_team: other ? form.custom_team : null,
      custom_league: other ? form.custom_league : null,
      group_size: Number(form.group_size),
      ...(source ? { source } : {}),
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Check the form"); return; }
    mut.mutate(parsed.data);
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <MarketingShell>
      <section className="mx-auto max-w-lg px-5 py-14 md:py-20">
        {mut.data ? (
          <div className="space-y-4">
            <h1 className="font-display text-5xl font-extrabold leading-none">
              {mut.data.status === "approved" ? "You're already in" : "You're on the list"}
            </h1>
            <p className="text-lg text-muted-foreground">
              {mut.data.status === "approved"
                ? "That email is approved. Use the link in your approval email to create your account, or sign in if you already have."
                : mut.data.already
                  ? "That email is already on the waitlist. We'll be in touch when your spot opens."
                  : "Thanks! We'll email you as soon as your group can get in."}
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <div>
              <h1 className="font-display text-5xl font-extrabold leading-none">Join the waitlist</h1>
              <p className="mt-3 text-muted-foreground">We're letting groups in a few at a time. Invited to a friend's group? Use the personal link they sent you.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="wl-first">First name</Label><Input id="wl-first" autoComplete="given-name" maxLength={40} value={form.first_name} onChange={set("first_name")} className="h-12" /></div>
              <div className="space-y-1.5"><Label htmlFor="wl-last">Last name</Label><Input id="wl-last" autoComplete="family-name" maxLength={40} value={form.last_name} onChange={set("last_name")} className="h-12" /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="wl-email">Email</Label><Input id="wl-email" type="email" autoComplete="email" maxLength={200} value={form.email} onChange={set("email")} className="h-12" /></div>
            <div className="space-y-1.5">
              <Label htmlFor="wl-team">Season ticket team</Label>
              <WaitlistTeamPicker
                teams={teams}
                value={form.team_id}
                onSelect={(teamId, customTeam) => setForm((current) => ({
                  ...current,
                  team_id: teamId,
                  custom_team: teamId === OTHER_TEAM ? (customTeam ?? "") : "",
                  custom_league: teamId === OTHER_TEAM ? current.custom_league : "",
                }))}
              />
            </div>
            {other && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="wl-custom-team">Team name</Label>
                  <Input id="wl-custom-team" maxLength={60} value={form.custom_team} onChange={set("custom_team")} className="h-12" placeholder="Chicago Dogs" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wl-custom-league">League</Label>
                  <Input id="wl-custom-league" maxLength={24} value={form.custom_league} onChange={set("custom_league")} className="h-12" placeholder="MLB" />
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="wl-size">People in your group</Label>
              <Input id="wl-size" type="number" inputMode="numeric" min={1} max={50} value={form.group_size} onChange={set("group_size")} className="h-12 w-32" />
            </div>
            <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={mut.isPending}>{mut.isPending ? "Saving…" : "Join the waitlist"}</Button>
            <LegalAgreement />
          </form>
        )}
      </section>
    </MarketingShell>
  );
}
