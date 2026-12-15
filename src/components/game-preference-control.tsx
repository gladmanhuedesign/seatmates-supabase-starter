import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Ban, Heart, Minus } from "lucide-react";
import { toast } from "sonner";
import { setPreference } from "@/lib/groups.functions";
import { errMsg } from "@/lib/format";
import type { Preference } from "@/lib/rules";

type PendingPreference = { gameId: string; value: Preference | null } | null;

/** Inline answers for an assigned season. Saving never changes the existing allocation. */
export function GamePreferenceControl({
  groupId,
  gameId,
  gameLabel,
  value,
}: {
  groupId: string;
  gameId: string;
  gameLabel: string;
  value: Preference | undefined;
}) {
  const answer = useServerFn(setPreference);
  const qc = useQueryClient();
  const [pending, setPending] = useState<PendingPreference>(null);
  const [busy, setBusy] = useState(false);
  const current = pending?.gameId === gameId ? pending.value : value;

  async function choose(selected: Preference | null) {
    if (busy) return;
    const next = current === selected ? null : selected;
    setPending({ gameId, value: next });
    setBusy(true);
    try {
      await answer({ data: { groupId, gameId, preference: next } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["group", groupId] }),
        qc.invalidateQueries({ queryKey: ["trades", groupId] }),
      ]);
      setPending(null);
    } catch (error) {
      setPending(null);
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-muted-foreground">Your preference</p>
      <div className="flex gap-1.5" role="group" aria-label={`Your preference for ${gameLabel}`}>
        <Choice
          label="Can't go"
          icon={<Ban className="size-4" />}
          selected={current === "cant"}
          selectedClass="border-destructive bg-destructive text-destructive-foreground"
          disabled={busy}
          onClick={() => choose("cant")}
        />
        <Choice
          label="Neutral"
          icon={<Minus className="size-4" />}
          selected={!current}
          selectedClass="border-foreground bg-foreground text-background"
          disabled={busy}
          onClick={() => choose(null)}
        />
        <Choice
          label="Really want"
          icon={<Heart className="size-4 text-accent fill-accent" />}
          selected={current === "want"}
          selectedClass="border-primary bg-primary text-primary-foreground"
          disabled={busy}
          onClick={() => choose("want")}
        />
      </div>
    </div>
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
