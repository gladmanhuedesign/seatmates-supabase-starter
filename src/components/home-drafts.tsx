import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarClock, Radio } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, Section } from "@/components/app-shell";
import { TeamBadge } from "@/components/team-badge";
import { Button } from "@/components/ui/button";
import { draftCountdownLabel, type HomeDraftCard } from "@/lib/home-drafts";

export function HomeDrafts({ drafts }: { drafts: HomeDraftCard[] }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!drafts.some((draft) => draft.state === "scheduled")) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [drafts]);

  if (!drafts.length) return null;

  return (
    <Section title="Your drafts">
      <div className="flex flex-col gap-3">
        {drafts.map((draft) => {
          const live = draft.state === "live";
          const startsAt = draft.scheduledAt ? Date.parse(draft.scheduledAt) : null;
          const starting = !live && startsAt !== null && startsAt <= now;
          return (
            <Card
              key={draft.groupId}
              className={`border-l-4 p-4 ${live ? "border-primary/60 bg-primary/5" : "border-accent/50"}`}
              style={draft.colors ? { borderLeftColor: draft.colors.primary } : undefined}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <TeamBadge leagueId={draft.leagueId} colors={draft.colors} size={40} className="shrink-0" />
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-bold ${live ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                        {live ? <Radio className="size-3.5" /> : <CalendarClock className="size-3.5" />}
                        {live ? "Live now" : starting ? "Starting now" : "Draft coming up"}
                      </span>
                      {draft.teamName && <span className="truncate text-xs font-semibold text-muted-foreground">{draft.teamName}</span>}
                    </div>
                    <h3 className="truncate font-display text-xl font-extrabold">{draft.groupName}</h3>
                    {live ? (
                      <p className="mt-1 text-sm text-muted-foreground">The room is open. Join now to follow the picks and take your turn.</p>
                    ) : (
                      <div className="mt-1">
                        <p className="text-sm text-muted-foreground">{starting ? "The scheduled start has arrived." : "Starts in"}</p>
                        {!starting && startsAt !== null && (
                          <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-primary" role="timer" aria-label={`Draft starts in ${draftCountdownLabel(startsAt - now)}`}>
                            {draftCountdownLabel(startsAt - now)}
                          </p>
                        )}
                        {draft.scheduledAt && <p className="mt-1 text-xs text-muted-foreground">{new Date(draft.scheduledAt).toLocaleString()}</p>}
                      </div>
                    )}
                  </div>
                </div>
                <Button asChild className="shrink-0 sm:self-center">
                  <Link to="/g/$groupId/draft" params={{ groupId: draft.groupId }}>
                    {live ? "Enter live draft" : "Open draft room"}<ArrowRight />
                  </Link>
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </Section>
  );
}
