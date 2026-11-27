import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";

export type CalGame = { id: string; starts_at: string; opponent_name: string };

/**
 * Month grid shared by the Season and Preferences pages.
 * `renderDay` draws the inside of a day that has games; `onPick` makes those days tappable.
 */
export function MonthCalendar<G extends CalGame>({
  games,
  renderDay,
  onPick,
  emptyLabel = "No games this month",
}: {
  games: G[];
  renderDay: (day: number, games: G[]) => ReactNode;
  onPick?: (day: number, games: G[]) => void;
  emptyLabel?: string;
}) {
  const first = games.find((g) => new Date(g.starts_at).getTime() > Date.now()) ?? games[0];
  const start = first ? new Date(first.starts_at) : new Date();
  const [cursor, setCursor] = useState(new Date(start.getFullYear(), start.getMonth(), 1));
  const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const lead = cursor.getDay();

  const byDay = new Map<number, G[]>();
  for (const g of games) {
    const d = new Date(g.starts_at);
    if (d.getFullYear() === cursor.getFullYear() && d.getMonth() === cursor.getMonth()) {
      byDay.set(d.getDate(), [...(byDay.get(d.getDate()) ?? []), g]);
    }
  }
  const hasAny = byDay.size > 0;

  return (
    <Card className="p-3">
      <div className="mb-3 flex items-center justify-between">
        <Button
          size="icon"
          variant="ghost"
          aria-label="Previous month"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
        >
          <ChevronLeft />
        </Button>
        <p className="font-display text-lg font-bold">{cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Next month"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
        >
          <ChevronRight />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-muted-foreground">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={i}>{d}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: lead }).map((_, i) => (
          <div key={`l${i}`} />
        ))}
        {Array.from({ length: days }).map((_, i) => {
          const day = i + 1;
          const gs = byDay.get(day) ?? [];
          if (gs.length === 0) {
            return (
              <div key={day} className="aspect-square rounded-md p-1 text-xs text-muted-foreground">
                {day}
              </div>
            );
          }
          const body = renderDay(day, gs);
          const label = `${day}: ${gs.map((g) => `vs ${g.opponent_name}`).join(", ")}`;
          if (!onPick) {
            return (
              <div key={day} className="aspect-square rounded-md">
                {body}
              </div>
            );
          }
          return (
            <button
              key={day}
              type="button"
              onClick={() => onPick(day, gs)}
              aria-label={label}
              className="aspect-square rounded-md text-left"
            >
              {body}
            </button>
          );
        })}
      </div>
      {!hasAny && <p className="mt-3 text-center text-xs text-muted-foreground">{emptyLabel}</p>}
    </Card>
  );
}
