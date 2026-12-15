import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Ban, CalendarDays, Heart, List, Minus } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Card, DateStub, Empty, Section } from "@/components/app-shell";
import { GroupTabs } from "@/components/group-nav";
import { GroupHero } from "@/components/group-hero";
import { MonthCalendar } from "@/components/month-calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { groupQuery } from "@/lib/queries";
import { setPrefDeadline, setPreference, startAssignment, submitPreferences } from "@/lib/groups.functions";
import { errMsg, gameDate, gameTime, memberBg } from "@/lib/format";
import {
  assignmentReady,
  gamesNobodyCanGo,
  prefsEditable,
  type AssignGame,
  type AssignMember,
  type Preference,
} from "@/lib/rules";

type Search = { view?: "list" | "calendar" };

export const Route = createFileRoute("/_authenticated/g/$groupId_/prefs")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): Search =>
    s["view"] === "calendar" || s["view"] === "list" ? { view: s["view"] } : {},
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Games you can go to — Rowbird" },
      { name: "description", content: "Say which games you can't go to and which you really want." },
      { property: "og:title", content: "Games you can go to — Rowbird" },
      { property: "og:description", content: "Say which games you can't go to and which you really want." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(groupQuery(params.groupId)),
  component: PrefsPage,
});

const PRESETS = [
  { label: "1 hour", hours: 1 },
  { label: "1 day", hours: 24 },
  { label: "3 days", hours: 72 },
];

function pad(n: number) {
  return String(n).padStart(2, "0");
}
/** ISO -> the value a datetime-local box wants (local wall clock). */
function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function PrefsPage() {
  const { groupId } = Route.useParams();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(groupQuery(groupId));
  const answer = useServerFn(setPreference);
  const finish = useServerFn(submitPreferences);
  const setDeadline = useServerFn(setPrefDeadline);
  const begin = useServerFn(startAssignment);
  const [busy, setBusy] = useState<string | null>(null);
  const [mine, setMine] = useState<Record<string, Preference>>(data.myPrefs);
  const [when, setWhen] = useState(toLocalInput(data.group.prefDeadline));
  const [picked, setPicked] = useState<string[] | null>(null);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const view = search.view ?? "list";

  const refresh = () => qc.invalidateQueries({ queryKey: ["group", groupId] });
  const editable = prefsEditable(data.group.assignStartedAt);
  const roster = data.members.filter((m) => m.shareWeight > 0);
  const me = data.members.find((m) => m.userId === data.me);
  const submitted = !!me?.submittedAt;
  const ready = assignmentReady(roster.map((m) => !!m.submittedAt), data.group.prefDeadline);
  const upcoming = data.games.filter((g) => new Date(g.starts_at).getTime() > Date.now() - 4 * 3600_000);
  const games: AssignGame[] = upcoming.map((g) => ({ id: g.id, startsAt: g.starts_at, opponentName: g.opponent_name }));
  const rosterMembers: AssignMember[] = roster.map((m) => ({
    id: m.userId,
    shareWeight: m.shareWeight,
    prefs: data.memberPrefs?.[m.userId] ?? {},
  }));
  const nobodyCanGo = new Set(data.isAdmin ? gamesNobodyCanGo(games, rosterMembers) : []);
  const hasAssignments = data.holdings.some((h) => h.holder_id);

  if (hasAssignments) return <Navigate to="/g/$groupId" params={{ groupId }} replace />;

  if (!data.isMember) {
    return (
      <AppShell heroSize="short" hero={<GroupHero group={data.group} isAdmin={data.isAdmin} compact />}>
        <GroupTabs groupId={groupId} isMember={data.isMember} isAdmin={data.isAdmin} />
        <Empty>Only members who share the plan can answer this.</Empty>
      </AppShell>
    );
  }

  async function onAnswer(gameId: string, next: Preference | null) {
    if (!editable) return;
    const before = mine;
    const copy = { ...before };
    if (next === null) delete copy[gameId];
    else copy[gameId] = next;
    setMine(copy);
    try {
      await answer({ data: { groupId, gameId, preference: next } });
      await refresh();
    } catch (e) {
      setMine(before);
      toast.error(errMsg(e));
    }
  }

  async function onFinish() {
    setBusy("finish");
    try {
      await finish({ data: { groupId } });
      await refresh();
      toast.success("Done — you can still change your answers until games start going out");
      await navigate({ to: "/g/$groupId", params: { groupId } });
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(null);
  }

  async function onSaveDeadline(iso: string | null) {
    setBusy("deadline");
    try {
      await setDeadline({ data: { groupId, deadline: iso } });
      await refresh();
      toast.success(iso ? "Deadline set" : "Deadline cleared");
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(null);
  }

  async function onStart() {
    if (!confirm("This locks everyone's answers and lets you hand games out. Continue?")) return;
    setBusy("start");
    try {
      await begin({ data: { groupId } });
      await refresh();
      toast.success("Answers locked — games can be handed out");
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(null);
  }

  return (
    <AppShell
     
      heroSize="short"
      hero={<GroupHero group={data.group} isAdmin={data.isAdmin} compact />}
      lead={<GroupTabs groupId={groupId} isMember={data.isMember} isAdmin={data.isAdmin} />}
      aside={
      <Card className="mb-5 p-4 lg:mb-0">
        <p className="font-semibold">
          {editable ? "Tell us which games you can make it to" : "Games have started being handed out"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {editable
            ? "Mark the games you can't go to and the ones you really want. Leaving a game unmarked is fine — it means you're neutral. Everyone in your group can see your answers."
            : "Your answers are locked, so the split uses one stable set."}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className={`rounded-full px-2.5 py-1 font-semibold ${submitted ? "bg-success/15 text-success" : "bg-secondary text-secondary-foreground"}`}>
            {submitted ? "You said you're done" : "You haven't said you're done"}
          </span>
          <span className="text-muted-foreground">
            {data.group.prefDeadline
              ? `Answers close ${new Date(data.group.prefDeadline).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`
              : "No deadline set yet"}
          </span>
        </div>
        {editable && (
          <Button className="mt-3 w-full" onClick={onFinish} disabled={busy === "finish"}>
            {submitted ? "Save my answers again" : "I'm done answering"}
          </Button>
        )}
      </Card>
      }
    >

      {upcoming.length === 0 ? (
        <Empty>
          No games in the plan yet.{" "}
          {data.isAdmin ? (
            <Link to="/g/$groupId/setup" params={{ groupId }} className="font-semibold team-link">
              Load the schedule in Setup
            </Link>
          ) : (
            "Ask an admin to load the schedule."
          )}
        </Empty>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <p className="mr-auto text-sm font-semibold">Your games ({upcoming.length})</p>
            <Button size="sm" variant={view === "list" ? "default" : "outline"} onClick={() => navigate({ search: (p) => ({ ...p, view: "list" }) })}>
              <List /> List
            </Button>
            <Button size="sm" variant={view === "calendar" ? "default" : "outline"} onClick={() => navigate({ search: (p) => ({ ...p, view: "calendar" }) })}>
              <CalendarDays /> Calendar
            </Button>
          </div>

          {view === "calendar" ? (
            <div className="space-y-2">
              <MonthCalendar
                games={upcoming}
                onPick={(_day, gs) => setPicked(gs.map((g) => g.id))}
                renderDay={(day, gs) => {
                  const g = gs[0];
                  if (!g) return null;
                  const p = mine[g.id];
                  return (
                    <div
                      className={`flex h-full w-full flex-col items-start justify-between rounded-md p-1 text-xs font-bold ${
                        p === "cant"
                          ? "bg-destructive text-destructive-foreground"
                          : p === "want"
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-secondary-foreground"
                      }`}
                    >
                      <span className="flex w-full items-center justify-between gap-1">
                        <span>{day}</span>
                        {p === "cant" && <Ban className="size-3 shrink-0" />}
                        {p === "want" && <Heart className="size-3 shrink-0 text-accent fill-accent" />}
                      </span>
                      <span className="w-full truncate text-[9px] font-semibold opacity-90">
                        {gs.length > 1 ? `${gs.length} games` : g.opponent_name.split(" ").slice(-1)[0]}
                      </span>
                    </div>
                  );
                }}
              />
              <p className="flex flex-wrap items-center gap-3 px-1 text-[11px] font-semibold text-muted-foreground">
                <span className="flex items-center gap-1">
                  <span className="size-2.5 rounded-full bg-primary" /> Really want
                </span>
                <span className="flex items-center gap-1">
                  <span className="size-2.5 rounded-full bg-secondary ring-1 ring-border" /> Neutral
                </span>
                <span className="flex items-center gap-1">
                  <span className="size-2.5 rounded-full bg-destructive" /> Can't go
                </span>
                <span className="ml-auto">Tap a day to answer</span>
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
            {upcoming.map((g) => {
              const current = mine[g.id];
              return (
                <Card key={g.id} className="p-2.5">
                  <div className="flex items-center gap-3">
                    <DateStub iso={g.starts_at} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">vs {g.opponent_name}</p>
                      <p className="text-xs text-muted-foreground">{gameTime(g.starts_at)}</p>
                    </div>
                  </div>
                  <div className="mt-2 flex gap-1.5" role="group" aria-label={`Your answer for ${g.opponent_name} on ${gameTime(g.starts_at)}`}>
                    <Choice
                      label="Can't go"
                      icon={<Ban className="size-4" />}
                      selected={current === "cant"}
                      selectedClass="border-destructive bg-destructive text-destructive-foreground"
                      disabled={!editable}
                      onClick={() => onAnswer(g.id, current === "cant" ? null : "cant")}
                    />
                    <Choice
                      label="Neutral"
                      icon={<Minus className="size-4" />}
                      selected={!current}
                      selectedClass="border-foreground bg-foreground text-background"
                      disabled={!editable}
                      onClick={() => onAnswer(g.id, null)}
                    />
                    <Choice
                      label="Really want"
                      icon={<Heart className="size-4 text-accent fill-accent" />}
                      selected={current === "want"}
                      selectedClass="border-primary bg-primary text-primary-foreground"
                      disabled={!editable}
                      onClick={() => onAnswer(g.id, current === "want" ? null : "want")}
                    />
                  </div>
                </Card>
              );
            })}
            </div>
          )}
        </>
      )}

      {data.isAdmin && (
        <>
          <Section title="Who's done answering">
            <Card className="divide-y p-1">
              {roster.length === 0 && <p className="px-3 py-3 text-sm text-muted-foreground">Nobody has a share in this group yet.</p>}
              {roster.map((m) => (
                <div key={m.userId} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <span className={`size-2.5 shrink-0 rounded-full ${memberBg(m.color)}`} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{m.userId === data.me ? "Me" : m.name || "Member"}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${m.submittedAt ? "bg-success/15 text-success" : "bg-secondary text-secondary-foreground"}`}>
                    {m.submittedAt ? "Done" : "Not done"}
                  </span>
                </div>
              ))}
            </Card>
          </Section>

          <Section title="Answer window">
            <Card className="space-y-3 p-4">
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <Button
                    key={p.hours}
                    size="sm"
                    variant="outline"
                    disabled={busy !== null || !editable}
                    onClick={() => onSaveDeadline(new Date(Date.now() + p.hours * 3600_000).toISOString())}
                  >
                    {p.label}
                  </Button>
                ))}
                <Button size="sm" variant="outline" disabled={busy !== null || !editable} onClick={() => onSaveDeadline(null)}>
                  No deadline
                </Button>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="deadline">Or pick a date and time</Label>
                <div className="flex gap-2">
                  <Input
                    id="deadline"
                    type="datetime-local"
                    value={when}
                    disabled={busy !== null || !editable}
                    onChange={(e) => setWhen(e.target.value)}
                  />
                  <Button
                    variant="outline"
                    disabled={busy !== null || !editable || !when}
                    onClick={() => onSaveDeadline(new Date(when).toISOString())}
                  >
                    Set
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Games can be handed out once everybody with a share says they're done, or once the deadline passes.
              </p>
              <Button className="w-full" onClick={onStart} disabled={busy === "start" || !editable || !ready}>
                {busy === "start" ? "Locking…" : editable ? "Lock answers and start handing out games" : "Answers are locked"}
              </Button>
              {editable && !ready && (
                <p className="text-xs text-muted-foreground">
                  {roster.length === 0
                    ? "Add people with a share first."
                    : "Waiting on: " + roster.filter((m) => !m.submittedAt).map((m) => (m.userId === data.me ? "me" : m.name || "Member")).join(", ")}
                </p>
              )}
            </Card>
          </Section>

          <Section title="Everyone's answers">
            {nobodyCanGo.size > 0 && (
              <p className="mb-2 rounded-lg bg-accent/10 px-3 py-2 text-sm font-semibold text-accent">
                {nobodyCanGo.size} game{nobodyCanGo.size > 1 ? "s" : ""} nobody can go to — {nobodyCanGo.size === 1 ? "it still" : "they still"} get handed out.
              </p>
            )}
            <div className="flex flex-col gap-2.5">
              {upcoming.map((g) => {
                const answers = roster
                  .map((m) => ({ m, p: data.memberPrefs?.[m.userId]?.[g.id] }))
                  .filter((x) => x.p);
                return (
                  <Card key={g.id} className="p-2.5">
                    <div className="flex items-center gap-3">
                      <DateStub iso={g.starts_at} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">vs {g.opponent_name}</p>
                        <p className="text-xs text-muted-foreground">{gameTime(g.starts_at)}</p>
                      </div>
                    </div>
                    {answers.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {answers.map(({ m, p }) => (
                          <span
                            key={m.userId}
                            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p === "cant" ? "bg-destructive text-destructive-foreground" : "bg-success/15 text-success"}`}
                          >
                            {m.userId === data.me ? "Me" : m.name || "Member"} · {p === "cant" ? "can't go" : "really wants"}
                          </span>
                        ))}
                      </div>
                    )}
                    {nobodyCanGo.has(g.id) && (
                      <p className="mt-2 text-xs font-bold text-accent">Nobody can go — this still gets handed out</p>
                    )}
                  </Card>
                );
              })}
            </div>
          </Section>
        </>
      )}

      {picked && picked.length > 0 && (
        <DaySheet
          games={upcoming.filter((g) => picked.includes(g.id))}
          mine={mine}
          editable={editable}
          onAnswer={onAnswer}
          onClose={() => setPicked(null)}
        />
      )}

      <p className="mb-7 text-xs text-muted-foreground">
        Games are only handed out after an admin starts it.{" "}
        <Link to="/g/$groupId/assign" params={{ groupId }} className="font-semibold team-link">
          Assign by hand
        </Link>
        , or use the{" "}
        <Link to="/g/$groupId/draft" params={{ groupId }} className="font-semibold team-link">
          Draft
        </Link>{" "}
        tab.
      </p>
    </AppShell>
  );
}

/** Bottom sheet for answering the games on one calendar day. */
function DaySheet({
  games,
  mine,
  editable,
  onAnswer,
  onClose,
}: {
  games: { id: string; starts_at: string; opponent_name: string }[];
  mine: Record<string, Preference>;
  editable: boolean;
  onAnswer: (gameId: string, next: Preference | null) => void;
  onClose: () => void;
}) {
  const first = games[0];
  if (!first) return null;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-w-2xl rounded-t-2xl">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl">
            {games.length === 1 ? `vs ${first.opponent_name}` : `${games.length} games that day`}
          </SheetTitle>
          <SheetDescription>
            {gameDate(first.starts_at)} · {gameTime(first.starts_at)}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4 pb-6">
          {games.map((g) => {
            const current = mine[g.id];
            return (
              <div key={g.id} className="space-y-2">
                {games.length > 1 && (
                  <p className="font-semibold">
                    vs {g.opponent_name} · {gameTime(g.starts_at)}
                  </p>
                )}
                <div
                  className="flex gap-1.5"
                  role="group"
                  aria-label={`Your answer for ${g.opponent_name} on ${gameDate(g.starts_at)}`}
                >
                  <Choice
                    label="Can't go"
                    icon={<Ban className="size-4" />}
                    selected={current === "cant"}
                    selectedClass="border-destructive bg-destructive text-destructive-foreground"
                    disabled={!editable}
                    onClick={() => onAnswer(g.id, current === "cant" ? null : "cant")}
                  />
                  <Choice
                    label="Neutral"
                    icon={<Minus className="size-4" />}
                    selected={!current}
                    selectedClass="border-foreground bg-foreground text-background"
                    disabled={!editable}
                    onClick={() => onAnswer(g.id, null)}
                  />
                  <Choice
                    label="Really want"
                    icon={<Heart className="size-4 text-accent fill-accent" />}
                    selected={current === "want"}
                    selectedClass="border-primary bg-primary text-primary-foreground"
                    disabled={!editable}
                    onClick={() => onAnswer(g.id, current === "want" ? null : "want")}
                  />
                </div>
              </div>
            );
          })}
          {!editable && <p className="text-xs text-muted-foreground">Answers are locked now, so you can't change these.</p>}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Choice({
  label,
  icon,
  selected,
  selectedClass,
  disabled,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  selected: boolean;
  selectedClass: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold disabled:opacity-50 ${selected ? selectedClass : "bg-card text-muted-foreground"}`}
    >
      {icon}
      {label}
    </button>
  );
}
