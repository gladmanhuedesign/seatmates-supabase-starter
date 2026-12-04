import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { monthLabel, type LookingFor } from "@/lib/game-status";

export type PostDraft = { pick: LookingFor["kind"]; opponent: string; month: string; note: string };

export function draftFrom(lf: LookingFor | null | undefined, note = ""): PostDraft {
  return {
    pick: lf?.kind ?? "any",
    opponent: lf?.kind === "opponent" ? lf.opponent : "",
    month: lf?.kind === "month" ? lf.month : "",
    note,
  };
}

/** The quick pick as stored, or an error message when it isn't complete. */
export function lookingForFrom(d: PostDraft): LookingFor | string {
  if (d.pick === "opponent") return d.opponent ? { kind: "opponent", opponent: d.opponent } : "Pick an opponent";
  if (d.pick === "month") return d.month ? { kind: "month", month: d.month } : "Pick a month";
  return { kind: d.pick };
}

const PICKS: { value: LookingFor["kind"]; label: string }[] = [
  { value: "any", label: "Any game" },
  { value: "weekend", label: "Any weekend game" },
  { value: "opponent", label: "A specific opponent" },
  { value: "month", label: "A game in…" },
];

/** "Looking for" quick picks plus a free-text note, shared by the game sheet and the Trades board. */
export function TradePostFields({ value, onChange, opponents, months }: { value: PostDraft; onChange: (d: PostDraft) => void; opponents: string[]; months: string[] }) {
  return (
    <div className="space-y-3">
      <div>
        <Label>Looking for</Label>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {PICKS.map((p) => (
            <button
              key={p.value}
              type="button"
              aria-pressed={value.pick === p.value}
              onClick={() => onChange({ ...value, pick: p.value })}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-left text-sm font-semibold transition ${value.pick === p.value ? "border-primary bg-primary/10 text-primary" : "bg-card hover:bg-secondary"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {value.pick === "opponent" && (
        <Select value={value.opponent} onValueChange={(v) => onChange({ ...value, opponent: v })}>
          <SelectTrigger aria-label="Opponent"><SelectValue placeholder="Pick from the schedule" /></SelectTrigger>
          <SelectContent>
            {opponents.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
      {value.pick === "month" && (
        <Select value={value.month} onValueChange={(v) => onChange({ ...value, month: v })}>
          <SelectTrigger aria-label="Month"><SelectValue placeholder="Pick a month" /></SelectTrigger>
          <SelectContent>
            {months.map((m) => <SelectItem key={m} value={m}>{monthLabel(m)}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
      <div>
        <Label htmlFor="post-note">Note (optional)</Label>
        <Input id="post-note" className="mt-1.5" value={value.note} maxLength={200} onChange={(e) => onChange({ ...value, note: e.target.value })} placeholder="e.g. a Saturday matinee would be perfect" />
      </div>
    </div>
  );
}
