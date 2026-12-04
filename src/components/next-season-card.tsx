import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createNextSeason } from "@/lib/nav.functions";
import { errMsg } from "@/lib/format";
import { sportForLeague } from "@/lib/rules";
import { nextSeason, seasonLabel } from "@/lib/season-rollover";

/** For admins near the end of a season: start next season's group with the same people. */
export function NextSeasonCard({ groupId, groupName, season, leagueId }: { groupId: string; groupName: string; season: string; leagueId: number | null }) {
  const spans = leagueId !== null && sportForLeague(leagueId) !== "mlb";
  const label = seasonLabel(nextSeason(season), spans);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(`${groupName} ${label}`);
  const [busy, setBusy] = useState(false);
  const create = useServerFn(createNextSeason);
  const qc = useQueryClient();
  const navigate = useNavigate();

  async function submit() {
    setBusy(true);
    try {
      const res = await create({ data: { groupId, name: name.trim() } });
      await Promise.all([qc.invalidateQueries({ queryKey: ["groups"] }), qc.invalidateQueries({ queryKey: ["home"] })]);
      toast.success(res.scheduleReady ? "Next season is ready" : "Next season is set up. Games will appear once the schedule is published.");
      setOpen(false);
      await navigate({ to: "/g/$groupId", params: { groupId: res.id } });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Card className="mb-3 border-primary/50 p-4">
        <p className="flex items-center gap-2 font-semibold"><CalendarPlus className="size-5 text-primary" /> Set up next season</p>
        <p className="mt-1 text-sm text-muted-foreground">Start {label} with the same members, roles, shares and circles. Games, trades and the ledger start fresh.</p>
        <Button size="sm" className="mt-3" onClick={() => setOpen(true)}>Set up {label}</Button>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set up next season</DialogTitle>
            <DialogDescription>Copies members, roles, shares, dues, season cost, seats and circles. People who were invited but never joined aren't carried over.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="next-season-name">Group name</Label>
            <Input id="next-season-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </div>
          <DialogFooter>
            <Button className="w-full" disabled={busy || !name.trim()} onClick={submit}>{busy ? "Creating…" : "Create next season"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
