import { Ban, Heart } from "lucide-react";
import type { ReactNode } from "react";
import { Card, DateStub } from "@/components/app-shell";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { gameDate, gameTime } from "@/lib/format";
import type { RowStatus, RowTone } from "@/lib/game-row";
import type { Preference } from "@/lib/rules";

const TONE: Record<RowTone, string> = {
  attention: "border-accent/60 bg-accent/10 text-accent",
  info: "border-border text-muted-foreground",
  done: "border-success/50 bg-success/10 text-success",
};

/** The one status label a row may carry: mono, uppercase, small radius, coloured by meaning. */
export function RowStatusLabel({ status, className = "inline-flex" }: { status: RowStatus; className?: string }) {
  return (
    <span className={`h-6 max-w-full shrink-0 items-center whitespace-nowrap rounded border px-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${TONE[status.tone]} ${className}`}>
      <span className="truncate">{status.label}</span>
    </span>
  );
}

export type RowHolder = { id: string | null; name: string | null; avatar?: string | null | undefined; color?: number | undefined; me: boolean };

/**
 * A game in a group's list. Title and holder on the left; on the right at most one status label,
 * one action and the menu. The viewer's own games are marked once: accent edge and accent date tile.
 */
export function GameRow({
  title, fullTitle, startsAt, note, moved, holders, preference, status, onOpen, onManage, onAskSwap, menu,
}: {
  title: string;
  fullTitle: string;
  startsAt: string;
  /** Schedule state other than "scheduled", such as postponed. */
  note?: string | null;
  moved?: string | null;
  holders: RowHolder[];
  preference?: Preference | undefined;
  status: RowStatus | null;
  onOpen: () => void;
  onManage?: (() => void) | undefined;
  onAskSwap?: (() => void) | undefined;
  menu?: ReactNode;
}) {
  const mine = holders.some((h) => h.me);
  const others = holders.filter((h) => !h.me);
  const who = holders.length === 0 ? "unassigned" : [mine ? "your game" : null, ...others.map((h) => h.name ?? "Unassigned")].filter(Boolean).join(", ");
  const label = [fullTitle, `${gameDate(startsAt)} ${gameTime(startsAt)}`, who, status?.label, preference === "want" ? "you really want this" : preference === "cant" ? "you can't go" : null].filter(Boolean).join(", ");

  return (
    <Card
      className={`group relative flex flex-wrap items-center gap-x-2 gap-y-1.5 border-l-[3px] p-3 sm:flex-nowrap sm:gap-3 ${mine ? "" : "border-l-border"}`}
      style={mine ? { borderLeftColor: "var(--team-accent)" } : undefined}
    >
      <button
        type="button"
        aria-label={label}
        onClick={onOpen}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left outline-hidden after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        <DateStub iso={startsAt} neutral={!mine} />
        <span className="block min-w-0 flex-1">
          <span className="block truncate font-semibold">{title}</span>
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted-foreground">
            <span className="flex min-w-0 max-w-full flex-wrap items-center gap-x-1.5">
              <span className="shrink-0">{gameTime(startsAt)}</span>
              {note && <span className="shrink-0 capitalize">· {note}</span>}
              <span aria-hidden>·</span>
              {holders.length === 0 && <span>Unassigned</span>}
              {mine && <span className="shrink-0 font-medium text-foreground">Your game</span>}
              {others.map((h) => (
                <span key={h.id ?? "none"} className="flex min-w-0 items-center gap-1">
                  {h.id && <MemberAvatar name={h.name} avatar={h.avatar} color={h.color} size={16} />}
                  <span className="truncate">{h.name ?? "Unassigned"}</span>
                </span>
              ))}
            </span>
            {preference === "want" && <span className="flex shrink-0 items-center gap-1"><span aria-hidden>·</span><Heart className="size-3 text-accent fill-accent" aria-hidden />You really want this</span>}
            {preference === "cant" && <span className="flex shrink-0 items-center gap-1"><span aria-hidden>·</span><Ban className="size-3" aria-hidden />You can't go</span>}
          </span>
          {moved && <span className="block text-xs font-bold text-accent">{moved}</span>}
        </span>
      </button>
      {(status || onManage || onAskSwap || menu) && (
        <div className="relative z-10 flex shrink-0 items-center gap-1 sm:gap-3">
          {status && <RowStatusLabel status={status} className="hidden sm:inline-flex" />}
          {onManage && <button type="button" onClick={onManage} aria-label={`Manage ${fullTitle} on ${gameDate(startsAt)}: offer or trade`} className="team-link cursor-pointer rounded px-1 py-1.5 text-sm font-semibold outline-hidden focus-visible:ring-2 focus-visible:ring-ring">Manage</button>}
          {onAskSwap && <Button size="sm" variant="outline" className="row-hover-action" onClick={onAskSwap}>Ask to swap</Button>}
          {menu}
        </div>
      )}
      {status && <span className="flex basis-full pl-[4.25rem] sm:hidden"><RowStatusLabel status={status} /></span>}
    </Card>
  );
}
