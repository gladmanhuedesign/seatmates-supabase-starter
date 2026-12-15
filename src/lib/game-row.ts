import type { GameActionKind } from "./game-status";

/**
 * One status label per game row, coloured by meaning:
 * attention (amber) = the viewer must act or it is their open offer;
 * info (grey outline) = something is happening, nothing to do; done (green) = finished.
 */
export type RowTone = "attention" | "info" | "done";
export type RowStatus = { label: string; tone: RowTone };

export type RowStatusInput = {
  /** The game's single action state, with the viewer's own seats first. */
  state: { kind: GameActionKind; mine: boolean; friendName?: string | null } | null;
  /** How many people asked for the viewer's own open offer; null when unknown or not theirs. */
  wantCount?: number | null;
  /** For a pending swap the viewer is part of: true when they sent it, false when it awaits their answer. */
  swapFromMe?: boolean | null;
  /** An offer exists that is no longer open (awarded, handoff under way). */
  offered?: boolean;
  /** Seats are held by an accepted trade. */
  reserved?: boolean;
};

export function gameRowStatus({ state, wantCount, swapFromMe, offered, reserved }: RowStatusInput): RowStatus | null {
  if (state?.friendName) return { label: `Given to ${state.friendName}`, tone: "done" };
  if (state?.kind === "offer") {
    if (!state.mine) return { label: "Up for grabs", tone: "info" };
    return { label: wantCount ? `Offered · ${wantCount} ${wantCount === 1 ? "wants" : "want"} it` : "Offered", tone: "attention" };
  }
  if (state?.kind === "post") return { label: "Open to trades", tone: "info" };
  if (state?.kind === "swap") {
    if (swapFromMe === true) return { label: "Swap sent", tone: "info" };
    if (swapFromMe === false) return { label: "Swap · your move", tone: "attention" };
    return { label: "Swap pending", tone: "info" };
  }
  if (reserved) return { label: "Trade reserved", tone: "info" };
  if (offered) return { label: "Offered", tone: "info" };
  return null;
}

/** The group's own team is always one side, so rows show only the opponent; the full matchup stays in the label. */
export function gameRowTitle(teamName: string | null | undefined, opponent: string) {
  return { short: `vs ${opponent}`, full: teamName ? `${teamName} vs ${opponent}` : `vs ${opponent}` };
}

export function firstName(name: string | null | undefined) {
  return (name ?? "").trim().split(/\s+/)[0] || "Member";
}
