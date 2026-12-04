import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, ArrowRight } from "lucide-react";
import { Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { groupQuery } from "@/lib/queries";
import { preferenceHomeState } from "@/lib/rules";
import { gameDate } from "@/lib/format";

export function HomePreferences({ groupId, showGroupName }: { groupId: string; showGroupName: boolean }) {
  const { data } = useQuery(groupQuery(groupId));
  if (!data) return null;
  const member = data.members.find((m) => m.userId === data.me);
  const { showPrompt } = preferenceHomeState({
    isMember: data.isMember && (member?.shareWeight ?? 0) > 0,
    isAdmin: data.isAdmin,
    submitted: !!member?.submittedAt,
    hasAssignments: data.holdings.some((h) => h.holder_id),
    assignStartedAt: data.group.assignStartedAt,
    gameCount: data.games.length,
  });
  if (!showPrompt) return null;
  return (
    <Card className="mb-5 flex flex-col gap-3 border-l-4 border-l-primary p-4 sm:flex-row sm:items-center">
      <CalendarCheck className="size-6 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Set game preferences</p>
        {showGroupName && <p className="text-sm text-muted-foreground">{data.group.name}</p>}
        {data.group.prefDeadline && <p className="text-xs text-muted-foreground">Due {gameDate(data.group.prefDeadline)}</p>}
      </div>
      <Button asChild className="shrink-0">
        <Link to="/g/$groupId/prefs" params={{ groupId }}>Set game preferences <ArrowRight /></Link>
      </Button>
    </Card>
  );
}