import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownToLine, ExternalLink, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { WaitlistTeamPicker } from "@/components/waitlist-team-picker";
import { listWaitlistTeams } from "@/lib/waitlist.functions";
import { requestGuideTemplate, type GuideTemplateRequestResult } from "@/lib/guides.functions";
import { OTHER_TEAM } from "@/lib/waitlist-entry";
import { GUIDE_TEMPLATE_DOWNLOAD_PATH, GUIDE_TEMPLATE_SHEET_URL, GUIDE_TEMPLATE_SOURCE } from "@/content/guides";

const INPUT_CLASS = "flex h-12 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring md:text-sm";

export function TemplateDownloadButtons({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {GUIDE_TEMPLATE_SHEET_URL && (
        <Button asChild>
          <a href={GUIDE_TEMPLATE_SHEET_URL} target="_blank" rel="noreferrer">Make a copy in Google Sheets <ExternalLink /></a>
        </Button>
      )}
      <Button asChild variant={GUIDE_TEMPLATE_SHEET_URL ? "outline" : "default"}>
        <a href={GUIDE_TEMPLATE_DOWNLOAD_PATH} download="rowbird-season-ticket-draft-template.xlsx">Download it for Excel <ArrowDownToLine /></a>
      </Button>
    </div>
  );
}

export function GuideTemplateRequest() {
  const teams = useQuery({ queryKey: ["waitlist-teams"], queryFn: () => listWaitlistTeams(), staleTime: 60 * 60 * 1000 });
  const request = useServerFn(requestGuideTemplate);
  const [teamId, setTeamId] = useState("");
  const [customTeam, setCustomTeam] = useState("");
  const [result, setResult] = useState<GuideTemplateRequestResult | null>(null);
  const mutation = useMutation({
    mutationFn: (input: { email: string; team?: string; wants_updates: boolean; source: typeof GUIDE_TEMPLATE_SOURCE; website?: string }) => request({ data: input }),
    onSuccess: setResult,
  });

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    const form = new FormData(event.currentTarget);
    const customValue = String(form.get("custom_team") ?? "").trim();
    const selectedTeam = teamId === OTHER_TEAM ? customValue : teams.data?.find((team) => team.id === teamId)?.name;
    const website = String(form.get("website") ?? "");
    mutation.mutate({
      email: String(form.get("email") ?? ""),
      ...(selectedTeam ? { team: selectedTeam } : {}),
      wants_updates: form.get("wants_updates") === "on",
      source: GUIDE_TEMPLATE_SOURCE,
      ...(website ? { website } : {}),
    });
  }

  return (
    <section aria-labelledby="template-form-title" className="my-10 rounded-2xl border border-primary/30 bg-card p-5 sm:p-7">
      <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary">Free spreadsheet</p>
      <h2 id="template-form-title" className="mt-2 font-display text-2xl font-extrabold">Get the draft template</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">We’ll email you the links. You can also use the direct downloads below without entering your email.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="guide-email">Email address</Label>
          <input id="guide-email" name="email" type="email" autoComplete="email" required maxLength={200} placeholder="you@example.com" className={INPUT_CLASS} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="guide-team">Team <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <div id="guide-team">
            <WaitlistTeamPicker teams={teams.data ?? []} value={teamId} onSelect={(id, custom) => { setTeamId(id); setCustomTeam(id === OTHER_TEAM ? (custom ?? "") : ""); }} />
          </div>
        </div>
        {teamId === OTHER_TEAM && (
          <div className="space-y-1.5">
            <Label htmlFor="guide-custom-team">Team name</Label>
            <input id="guide-custom-team" name="custom_team" maxLength={80} defaultValue={customTeam} placeholder="Chicago Dogs" className={INPUT_CLASS} />
          </div>
        )}
        <label className="flex items-start gap-3 text-sm leading-5">
          <input type="checkbox" name="wants_updates" defaultChecked={false} className="mt-0.5 size-4 shrink-0 accent-primary" />
          <span>Send me occasional Rowbird updates</span>
        </label>
        <div className="hidden" aria-hidden="true">
          <Label htmlFor="guide-website">Leave this field empty</Label>
          <input id="guide-website" name="website" tabIndex={-1} autoComplete="off" className={INPUT_CLASS} />
        </div>
        {mutation.isError && <p role="alert" className="text-sm text-destructive">The email request didn’t go through. You can still get the template below.</p>}
        {result && (
          <p role="status" className="rounded-lg bg-primary/10 p-3 text-sm leading-6 text-foreground">
            {result.status === "sent" && "Check your inbox — your template links are on the way. The downloads are also below."}
            {result.status === "already" && "You’ve already requested the template today. Use either download below."}
            {result.status === "unavailable" && "Your template is ready below. If the email didn’t arrive, use either direct download."}
          </p>
        )}
        <Button type="submit" size="lg" className="h-12 w-full" disabled={mutation.isPending}>
          <Mail /> {mutation.isPending ? "Requesting…" : "Email me the template"}
        </Button>
      </form>
      <div className="mt-6 border-t pt-5">
        <p className="mb-3 text-sm text-muted-foreground">No email needed:</p>
        <TemplateDownloadButtons />
      </div>
    </section>
  );
}
