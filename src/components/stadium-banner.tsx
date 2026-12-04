import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getMapkitToken, saveTeamVenue, setGroupView } from "@/lib/mapkit.functions";
import { findPlace, loadMapkit } from "@/lib/mapkit-loader";
import { GroupHeading } from "@/components/group-heading";
import type { TeamColors } from "@/lib/team-colors";
import { errMsg } from "@/lib/format";
import { GroupHeaderOverlay } from "@/components/group-header-overlay";

type Coord = { lat: number; lng: number };

function useMapkit() {
  const token = useServerFn(getMapkitToken);
  const [mk, setMk] = useState<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  useEffect(() => {
    loadMapkit(async () => (await token()).token).then(setMk).catch(() => setMk(null));
  }, [token]);
  return mk;
}

/** Frozen, softly blurred Look Around view of the stadium, used as the group page banner. */
export function StadiumBanner({
  groupId, teamName, venue, view, isAdmin, title, leagueId, colors, compact = false, seatsLine,
}: {
  groupId: string; teamName: string | null; venue: Coord | null; view: Coord | null; isAdmin: boolean; title: string;
  groupName: string; seatsLine?: string | null; leagueId: number | null; colors: TeamColors | null; compact?: boolean;
}) {
  const mk = useMapkit();
  const saveVenue = useServerFn(saveTeamVenue);
  const [auto, setAuto] = useState<Coord | null>(venue);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const spot = view ?? auto;

  useEffect(() => {
    if (!mk || auto || !teamName) return;
    findPlace(mk, teamName).then((c) => {
      if (!c) { setFailed(true); return; }
      setAuto(c);
      saveVenue({ data: { groupId, ...c } }).catch(() => {});
    });
  }, [mk, auto, teamName, groupId, saveVenue]);

  useEffect(() => {
    if (!mk || !spot || !host.current) return;
    setFailed(false);
    host.current.innerHTML = "";
    const la = new mk.LookAround(host.current, new mk.Coordinate(spot.lat, spot.lng), { openDialog: false, showsDialogControl: false, showsCloseControl: false });
    la.addEventListener?.("error", () => setFailed(true));
    return () => { la.destroy?.(); };
  }, [mk, spot]);

  return (
    <div className="absolute inset-0 bg-linear-to-br from-field to-background">
      {!failed && (
        <div ref={host} aria-hidden className="pointer-events-none absolute inset-0 scale-110 blur-[3px] [&_*]:pointer-events-none" />
      )}
      <GroupHeaderOverlay colors={colors} />
      <div className={`absolute inset-x-0 z-20 mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-end gap-2 px-4 sm:px-6 ${compact ? "bottom-2" : "bottom-4"}`}>
        <GroupHeading teamName={title} detail={seatsLine || null} leagueId={leagueId} colors={colors} compact={compact} />
        {isAdmin && mk && (
          <Button size="sm" variant="secondary" className="shrink-0 rounded-full" onClick={() => setEditing(true)}>
            <Camera /> Change view
          </Button>
        )}
      </div>
      {editing && mk && (
        <ViewPicker mk={mk} groupId={groupId} start={spot} custom={!!view} onClose={() => setEditing(false)} />
      )}
    </div>
  );
}

function ViewPicker({ mk, groupId, start, custom, onClose }: { mk: any; groupId: string; start: Coord | null; custom: boolean; onClose: () => void }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const qc = useQueryClient();
  const save = useServerFn(setGroupView);
  const [pick, setPick] = useState<Coord | null>(start);
  const [mapEl, setMapEl] = useState<HTMLDivElement | null>(null);
  const [previewEl, setPreviewEl] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mapEl) return;
    const c = start ?? { lat: 39.5, lng: -98.35 };
    const map = new mk.Map(mapEl, { center: new mk.Coordinate(c.lat, c.lng), showsPointsOfInterest: true });
    map.region = new mk.CoordinateRegion(new mk.Coordinate(c.lat, c.lng), new mk.CoordinateSpan(0.006, 0.006));
    let marker = start ? new mk.MarkerAnnotation(new mk.Coordinate(c.lat, c.lng)) : null;
    if (marker) map.addAnnotation(marker);
    const onTap = (e: { pointOnPage: unknown }) => {
      const p = map.convertPointOnPageToCoordinate(e.pointOnPage);
      if (marker) map.removeAnnotation(marker);
      marker = new mk.MarkerAnnotation(p);
      map.addAnnotation(marker);
      setPick({ lat: p.latitude, lng: p.longitude });
    };
    map.addEventListener("single-tap", onTap);
    return () => map.destroy();
  }, [mk, mapEl, start]);

  useEffect(() => {
    if (!previewEl || !pick) return;
    previewEl.innerHTML = "";
    const la = new mk.LookAround(previewEl, new mk.Coordinate(pick.lat, pick.lng), { openDialog: false, showsDialogControl: false });
    return () => la.destroy?.();
  }, [mk, previewEl, pick]);

  async function submit(c: Coord | null) {
    try {
      await save({ data: { groupId, lat: c?.lat ?? null, lng: c?.lng ?? null } });
      await qc.invalidateQueries({ queryKey: ["group", groupId] });
      toast.success(c ? "Stadium view updated" : "Back to the automatic view");
      onClose();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Pick the stadium view</DialogTitle>
          <DialogDescription>Tap a street near the stadium. The preview shows what the banner will look like.</DialogDescription>
        </DialogHeader>
        <div ref={setMapEl} className="h-56 overflow-hidden rounded-lg border" />
        <div ref={setPreviewEl} className="h-32 overflow-hidden rounded-lg border bg-secondary" />
        <DialogFooter className="gap-2">
          {custom && <Button variant="ghost" onClick={() => submit(null)}>Use automatic</Button>}
          <Button disabled={!pick} onClick={() => submit(pick)}>Save view</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
