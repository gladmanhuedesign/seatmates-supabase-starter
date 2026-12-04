import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { gameDate } from "@/lib/format";
import { MemberAvatar } from "@/components/member-avatar";
import { preferenceHomeState } from "@/lib/rules";

type Member = { userId: string; name: string; avatar?: string | null; color: number; shareWeight: number; submittedAt: string | null };

export type OverviewProps = {
  groupId: string;
  isAdmin: boolean;
  me: string;
  team: string | null;
  season: string;
  pkg: { section: string; row: string; seats: string[] };
  members: Member[];
  peopleCount: number;
  prefDeadline: string | null;
  assignStartedAt: string | null;
  hasAssignments: boolean;
  gameCount: number;
  assignMethod?: string;
};

const STEPS = ["Join", "Preferences", "Hand out", "Season"] as const;

export function groupStage(p: Pick<OverviewProps, "members" | "peopleCount" | "assignStartedAt" | "hasAssignments">) {
  if (p.hasAssignments) return 3;
  if (p.assignStartedAt) return 2;
  if (p.members.length < p.peopleCount) return 0;
  return 1;
}

export function GroupOverview(p: OverviewProps) {
  const stage = groupStage(p);
  const sharers = p.members.filter((m) => m.shareWeight > 0);
  const done = sharers.filter((m) => m.submittedAt).length;
  const meSubmitted = !!p.members.find((m) => m.userId === p.me)?.submittedAt;
  const missing = Math.max(0, p.peopleCount - p.members.length);

  if (!preferenceHomeState({ ...p, isMember: true, submitted: meSubmitted }).showProgress) return null;

  return (
    <div className="mb-5 space-y-3">
      <Card className="p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold">{p.team ?? "No team yet"}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {p.season} · {p.gameCount} games
              {p.pkg.section ? ` · Sec ${p.pkg.section}, Row ${p.pkg.row}` : ""}
              {p.pkg.seats.length ? ` · Seats ${p.pkg.seats.join(", ")}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 -space-x-1.5">
            {p.members.slice(0, 6).map((m) => (
              <span key={m.userId} title={m.userId === p.me ? "You" : m.name}>
                <MemberAvatar name={m.name} avatar={m.avatar} color={m.color} size={28} className="ring-2 ring-card" />
              </span>
            ))}
          </div>
        </div>
        <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Group progress">
          {STEPS.map((step, i) => { const label = step === "Hand out" && p.assignMethod === "draft" ? "Draft" : step; return (
            <li key={label} aria-current={i === stage ? "step" : undefined}>
              <div className={`h-1.5 rounded-full ${i <= stage ? "bg-primary" : "bg-secondary"}`} />
              <p className={`mt-1.5 flex items-center gap-1 text-[11px] font-semibold ${i === stage ? "text-foreground" : "text-muted-foreground"}`}>
                {i < stage && <Check className="size-3 shrink-0 text-primary" />}
                <span className="truncate">{label}</span>
              </p>
            </li>
          ); })}
        </ol>
      </Card>

      <NextStep {...p} stage={stage} done={done} total={sharers.length} meSubmitted={meSubmitted} missing={missing} />
    </div>
  );
}

function NextStep({
  groupId, isAdmin, prefDeadline, assignMethod, stage, done, total, meSubmitted, missing,
}: OverviewProps & { stage: number; done: number; total: number; meSubmitted: boolean; missing: number }) {
  let title: string;
  let body: string;
  let action: { label: string; to: "/g/$groupId/prefs" | "/g/$groupId/setup" | "/g/$groupId/assign" } | null = null;

  if (stage === 0) {
    title = `Waiting for ${missing} more ${missing === 1 ? "person" : "people"} to join`;
    body = "Games can't be handed out until everyone you're splitting with has joined.";
    if (isAdmin) action = { label: "Invite people", to: "/g/$groupId/setup" };
  } else if (stage === 1 && !meSubmitted) {
    title = "Which games can you make it to?";
    body = "Mark the games you can't go to and the ones you really want before games get handed out.";
  } else if (stage === 1) {
    const allIn = total > 0 && done >= total;
    const pastDeadline = !!prefDeadline && new Date(prefDeadline).getTime() < Date.now();
    title = allIn ? "Everyone has answered" : "Waiting on preferences";
    body = allIn || pastDeadline
      ? isAdmin ? "You can start handing out games now." : "An admin will hand out games soon."
      : "Your answers are in. Games get handed out once everyone answers or the deadline passes.";
    if (isAdmin && (allIn || pastDeadline)) action = { label: "Start assignment", to: "/g/$groupId/prefs" };
  } else if (stage === 2) {
    title = "Games are being handed out";
    body = isAdmin ? "Preferences are locked. Finish handing out the games." : "Preferences are locked. You'll see your games here soon.";
    if (isAdmin) action = { label: "Hand out games", to: "/g/$groupId/assign" };
  } else {
    return null;
  }
  const showDraft = isAdmin && assignMethod === "draft" && stage >= 1;

  return (
    <Card className="border-l-4 border-l-accent p-4">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      {stage === 1 && total > 0 && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span>{done} of {total} members done</span>
            {prefDeadline && <span className="text-muted-foreground">Due {gameDate(prefDeadline)}</span>}
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(done / total) * 100}%` }} />
          </div>
        </div>
      )}
      {(action || showDraft) && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          {action && (
            <Button asChild className="h-10 w-full sm:w-auto">
              <Link to={action.to} params={{ groupId }}>{action.label} <ArrowRight /></Link>
            </Button>
          )}
          {showDraft && (
            <Button asChild variant="outline" className="h-10 w-full sm:w-auto">
              <Link to="/g/$groupId/draft" params={{ groupId }}>Open live draft <ArrowRight /></Link>
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
