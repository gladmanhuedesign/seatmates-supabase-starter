import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { MarketingShell, marketingHead } from "@/components/marketing-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { joinWaitlist, listWaitlistTeams } from "@/lib/waitlist.functions";

const teamsQuery = queryOptions({ queryKey: ["waitlist-teams"], queryFn: () => listWaitlistTeams(), staleTime: 60 * 60 * 1000 });

export const Route = createFileRoute("/waitlist")({
  head: () => marketingHead("Join the Rowbird waitlist", "Tell us your team and how many people share your season tickets. We're letting groups in a few at a time."),
  loader: ({ context }) => context.queryClient.ensureQueryData(teamsQuery),
  component: Waitlist,
  errorComponent: () => <MarketingShell><p className="mx-auto max-w-md px-5 py-20 text-center text-muted-foreground">The waitlist couldn't load. Refresh to try again.</p></MarketingShell>,
});

function Waitlist() {
  const { data: teams } = useSuspenseQuery(teamsQuery);
  const join = useServerFn(joinWaitlist);
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", team_id: "", group_size: "4" });
  const byLeague = useMemo(() => {
    const m = new Map<string, typeof teams>();
    for (const t of teams) m.set(t.league, [...(m.get(t.league) ?? []), t]);
    return [...m.entries()].sort();
  }, [teams]);
  const mut = useMutation({
    mutationFn: (d: { first_name: string; last_name: string; email: string; team_id: string; group_size: number }) => join({ data: d }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong"),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.first_name.trim() || !form.last_name.trim()) { toast.error("Add your first and last name"); return; }
    if (!form.email.includes("@")) { toast.error("Enter your email"); return; }
    if (!form.team_id) { toast.error("Pick your team"); return; }
    const size = Number(form.group_size);
    if (!Number.isInteger(size) || size < 1 || size > 50) { toast.error("Group size should be between 1 and 50"); return; }
    mut.mutate({ ...form, group_size: size });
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
                ? "That email is approved. Create your account to get started."
                : mut.data.already
                  ? "That email is already on the waitlist. We'll be in touch when your spot opens."
                  : "Thanks! We'll email you as soon as your group can get in."}
            </p>
            {mut.data.status === "approved" && <Button asChild size="lg"><Link to="/auth" search={{ mode: "signup" }}>Create my account</Link></Button>}
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <div>
              <h1 className="font-display text-5xl font-extrabold leading-none">Join the waitlist</h1>
              <p className="mt-3 text-muted-foreground">We're letting groups in a few at a time. Invited to a friend's group already? <Link to="/auth" search={{ mode: "signup" }} className="text-primary underline">Sign up here</Link>.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="wl-first">First name</Label><Input id="wl-first" autoComplete="given-name" maxLength={40} value={form.first_name} onChange={set("first_name")} className="h-12" /></div>
              <div className="space-y-1.5"><Label htmlFor="wl-last">Last name</Label><Input id="wl-last" autoComplete="family-name" maxLength={40} value={form.last_name} onChange={set("last_name")} className="h-12" /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="wl-email">Email</Label><Input id="wl-email" type="email" autoComplete="email" maxLength={200} value={form.email} onChange={set("email")} className="h-12" /></div>
            <div className="space-y-1.5">
              <Label htmlFor="wl-team">Season ticket team</Label>
              <Select value={form.team_id} onValueChange={(v) => setForm({ ...form, team_id: v })}>
                <SelectTrigger id="wl-team" className="h-12"><SelectValue placeholder="Pick your team" /></SelectTrigger>
                <SelectContent>
                  {byLeague.map(([league, list]) => (
                    <SelectGroup key={league}>
                      <SelectLabel>{league}</SelectLabel>
                      {list.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wl-size">People in your group</Label>
              <Input id="wl-size" type="number" inputMode="numeric" min={1} max={50} value={form.group_size} onChange={set("group_size")} className="h-12 w-32" />
            </div>
            <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={mut.isPending}>{mut.isPending ? "Saving…" : "Join the waitlist"}</Button>
          </form>
        )}
      </section>
    </MarketingShell>
  );
}
