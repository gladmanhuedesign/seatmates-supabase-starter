import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Ban, Check, EllipsisVertical, Heart, Minus } from "lucide-react";
import { toast } from "sonner";
import { setPreference } from "@/lib/groups.functions";
import { errMsg } from "@/lib/format";
import { preferenceStatusText } from "@/lib/preference-status";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Preference } from "@/lib/rules";

/**
 * The member's own answer for one game, tucked behind a three-dot menu so the
 * card stays focused on the offer / trade actions. Neutral shows no status.
 */
export function GamePreferenceMenu({
  groupId,
  gameId,
  gameLabel,
  value,
  showAnswer = true,
  actions = [],
}: {
  groupId: string;
  gameId: string;
  gameLabel: string;
  value: Preference | undefined;
  /** False once answers are locked: the menu then only holds the row's actions. */
  showAnswer?: boolean;
  /** Row actions that also live here, so they stay reachable on touch screens. */
  actions?: { label: string; icon: ReactNode; onSelect: () => void }[];
}) {
  const answer = useServerFn(setPreference);
  const qc = useQueryClient();
  const [pending, setPending] = useState<Preference | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const current = pending === undefined ? value ?? null : pending;
  const status = preferenceStatusText(current);

  async function choose(selected: Preference | null) {
    if (busy) return;
    const next = current === selected ? null : selected;
    setPending(next);
    setBusy(true);
    try {
      await answer({ data: { groupId, gameId, preference: next } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["group", groupId] }),
        qc.invalidateQueries({ queryKey: ["trades", groupId] }),
      ]);
      setPending(undefined);
    } catch (error) {
      setPending(undefined);
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          className="shrink-0 px-2"
          disabled={busy}
          aria-label={!showAnswer ? `More for ${gameLabel}` : status ? `Your answer for ${gameLabel}: ${status}` : `Your answer for ${gameLabel}: no preference`}
        >
          <EllipsisVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {actions.map((a) => (
          <DropdownMenuItem key={a.label} onSelect={a.onSelect}>
            {a.icon}
            {a.label}
          </DropdownMenuItem>
        ))}
        {actions.length > 0 && showAnswer && <DropdownMenuSeparator />}
        {showAnswer && <>
        <DropdownMenuLabel>Your answer</DropdownMenuLabel>
        <DropdownMenuItem disabled={busy} onSelect={() => void choose("cant")}>
          <Ban className="size-4 text-destructive" />
          Can't go
          {current === "cant" && <Check className="ml-auto size-4" />}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={busy} onSelect={() => void choose("want")}>
          <Heart className="size-4 text-accent fill-accent" />
          Really want
          {current === "want" && <Check className="ml-auto size-4" />}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={busy} onSelect={() => void choose(null)}>
          <Minus className="size-4" />
          Neutral
          {current === null && <Check className="ml-auto size-4" />}
        </DropdownMenuItem>
        </>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Small read-only badge for the member's own answer. Renders nothing when neutral. */
export function GamePreferenceStatus({ value }: { value: Preference | undefined }) {
  const status = preferenceStatusText(value);
  if (!status) return null;
  return (
    <span
      className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
        value === "cant" ? "bg-destructive/15 text-destructive" : "bg-primary/15 text-primary"
      }`}
    >
      {value === "cant" ? <Ban className="size-3" /> : <Heart className="size-3 text-accent fill-accent" />}
      {status}
    </span>
  );
}
