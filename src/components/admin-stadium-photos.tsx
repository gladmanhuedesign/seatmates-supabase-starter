import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, X, RefreshCw, Upload, ImageIcon, Search, Shrink, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { listAdminStadiumPhotos, manageStadiumPhoto, uploadStadiumPhoto } from '@/lib/stadium-photo-admin.functions';
import { photoCandidateSchema, storedPhotoUrl, photoSrcSet, photoSizeUrl, type PhotoView } from '@/lib/stadium-photo-library';
import { clearPhotoMetadataCache } from '@/lib/stadium-photo-cache';
import { AdminPhotoSearch } from './admin-photo-search';
import { preparePhotoUpload } from '@/lib/stadium-photo-upload';
import { defaultInteriorPhoto } from '@/lib/default-interior-photos';
import { TeamColorRow, type Team } from '@/components/admin-team-colors';
import { GroupHeaderOverlay } from '@/components/group-header-overlay';
import { GroupHeading } from '@/components/group-heading';
import type { TeamColors } from '@/lib/team-colors';

const queryKey = ['admin-stadium-photos'];
type Photo = Awaited<ReturnType<typeof listAdminStadiumPhotos>>['photos'][number];
export function AdminStadiumPhotos({ teamColors }: { teamColors?: Team[] } = {}) {
  const list = useServerFn(listAdminStadiumPhotos);
  const manage = useServerFn(manageStadiumPhoto);
  const upload = useServerFn(uploadStadiumPhoto);
  const qc = useQueryClient();
  const query = useQuery({ queryKey, queryFn: () => list() });
  const [search, setSearch] = useState('');
  const [league, setLeague] = useState('all');
  const [previews, setPreviews] = useState<Record<string, TeamColors>>({});
  const updatePreview = useCallback((name: string, colors: TeamColors) => setPreviews((old) => ({ ...old, [name]: colors })), []);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState('');
  const [editing, setEditing] = useState<{ teamName: string; view: PhotoView } | null>(null);
  const [finding, setFinding] = useState<{ teamName: string; view: PhotoView } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  async function act(teamName: string, view: PhotoView, action: 'check' | 'approve' | 'reject' | 'remove') {
    setBusy(`${teamName}:${view}`);
    try { await manage({ data: { teamName, view, action } }); await qc.invalidateQueries({ queryKey });
      if (action === 'approve' || action === 'remove') { clearPhotoMetadataCache(); await qc.invalidateQueries({ predicate: (q) => /stadium|photo/.test(JSON.stringify(q.queryKey)) }); }
      if (action === 'remove') setRemoving(null);
      toast.success(action === 'remove' ? 'Interior photo removed · sport default active' : action === 'approve' ? 'Photo approved' : action === 'reject' ? 'Suggestion dismissed' : 'Photo check finished');
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't update photo"); } finally { setBusy(''); }
  }
  async function checkAll(action: 'check' | 'resize' = 'check') {
    setBusy('all');
    try {
      const teams = query.data?.teams ?? [];
      for (let i = 0; i < teams.length; i++) {
        const team = teams[i]; if (!team) continue;
        setProgress(`${i + 1} / ${teams.length} · ${team.name}`);
        await manage({ data: { teamName: team.name, view: 'exterior', action } });
        await qc.invalidateQueries({ queryKey });
      }
      toast.success(action === 'resize' ? 'Smaller photos ready' : 'Photo checks finished');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Photo check interrupted'); } finally { setBusy(''); setProgress(''); }
  }
  if (query.isPending) return <p role="status" className="py-8 text-muted-foreground">Loading stadium photos…</p>;
  if (query.isError) return <div className="py-8"><p>Couldn't load stadium photos.</p><Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>Try again</Button></div>;
  const photos = query.data.photos;
  const pending = photos.filter((p) => photoCandidateSchema.safeParse(p.candidate).success).length;
  const shown = query.data.teams.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()) && (league === 'all' || String(t.league_id) === league) && (!reviewOnly || photos.some((p) => p.team_name === t.name && p.candidate)));
  return <section className="pt-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-2xl font-bold">{teamColors ? 'Teams' : 'Stadium photos'}</h2><p className="mt-1 text-sm text-muted-foreground">{query.data.teams.length} teams · {photos.filter((p) => p.storage_path).length} photos · {pending} awaiting review</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!!busy} onClick={() => void checkAll('resize')}><Shrink />Create smaller sizes</Button><Button variant="outline" disabled={!!busy} onClick={() => void checkAll()}><RefreshCw className={busy === 'all' ? 'animate-spin' : ''} />Check all teams</Button></div>
    </div>
    {progress && <p role="status" className="mt-3 text-sm text-primary">{progress}</p>}
    <div className="mt-5 flex flex-wrap gap-3"><Input aria-label="Search stadium teams" placeholder="Search teams" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" /><select aria-label="Filter teams by league" value={league} onChange={(e) => setLeague(e.target.value)} className="h-9 rounded-md border bg-card px-3 text-sm"><option value="all">All leagues</option><option value="1">MLB</option><option value="12">NBA</option><option value="57">NHL</option></select><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reviewOnly} onChange={(e) => setReviewOnly(e.target.checked)} />Awaiting review</label></div>
    <div className="mt-5 grid gap-4">{shown.map((team) => {
      const colorTeam = teamColors?.find((t) => t.name === team.name);
      const colors = previews[team.name] ?? colorTeam?.colors ?? null;
      return <article key={team.name} className="rounded-lg border bg-card p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">{team.name}</h3><Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void act(team.name, 'exterior', 'check')}><RefreshCw className={busy.startsWith(team.name) ? 'animate-spin' : ''} />Re-check</Button></div>
      {colorTeam && <TeamColorRow team={colorTeam} embedded onPreviewChange={updatePreview} />}
      <div className="grid gap-6 md:grid-cols-2">{(['exterior', 'interior'] as const).map((view) => {
        const row = photos.find((p) => p.team_name === team.name && p.view_type === view);
        const parsed = photoCandidateSchema.safeParse(row?.candidate);
        const candidate = parsed.success ? parsed.data : null;
        return <div key={view} className="min-w-0"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-medium capitalize">{view}</h4><div className="flex gap-1"><Button size="sm" variant="ghost" disabled={!!busy} onClick={() => setFinding({ teamName: team.name, view })}><Search />Search</Button><Button size="sm" variant="ghost" disabled={!!busy} onClick={() => setEditing({ teamName: team.name, view })}><Upload />Upload</Button></div></div>
          {view === 'interior' && !row?.storage_path ? <DefaultPreview leagueId={team.league_id} label={`${team.name} default interior`} /> : <PhotoPreview photo={row?.storage_path ? row : null} label={`${team.name} ${view}`} colors={view === 'exterior' ? colors : null} teamName={team.name} leagueId={team.league_id} venue={row?.venue ?? ''} />}
          {view === 'interior' && row?.storage_path && <Button size="sm" variant="ghost" className="mt-2" disabled={!!busy} onClick={() => setRemoving(team.name)}><Trash2 />Remove</Button>}
          <p className="mt-2 text-xs text-muted-foreground">{row?.last_checked_at ? `Checked ${new Date(row.last_checked_at).toLocaleDateString()}` : 'Not checked yet'}{row?.pinned && row.storage_path ? ' · Manually selected' : ''}</p>
          {row?.last_error && <p className="mt-1 text-xs text-destructive">{row.last_error}</p>}
          {candidate && <div className="mt-4 border-t pt-3"><p className="mb-2 text-xs font-semibold text-accent">Suggested replacement</p><PhotoPreview photo={candidate} label={`${team.name} suggested ${view}`} colors={view === 'exterior' ? colors : null} teamName={team.name} leagueId={team.league_id} venue={candidate.venue} /><div className="mt-3 flex gap-2"><Button size="sm" disabled={!!busy} onClick={() => void act(team.name, view, 'approve')}><Check />Approve</Button><Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void act(team.name, view, 'reject')}><X />Dismiss</Button></div></div>}
        </div>;
      })}</div>
    </article>; })}</div>
    {!shown.length && <p className="py-8 text-muted-foreground">No teams found.</p>}
    <Dialog open={!!removing} onOpenChange={(open) => { if (!open && !busy) setRemoving(null); }}><DialogContent><DialogHeader><DialogTitle>Remove interior photo?</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">{removing} will use its sport default until you choose a replacement. The exterior photo stays unchanged.</p><div className="flex justify-end gap-2"><Button variant="ghost" disabled={!!busy} onClick={() => setRemoving(null)}>Cancel</Button><Button disabled={!!busy} onClick={() => { if (removing) void act(removing, 'interior', 'remove'); }}><Trash2 />{busy ? 'Removing…' : 'Remove photo'}</Button></div></DialogContent></Dialog>
    {finding && <AdminPhotoSearch key={`${finding.teamName}:${finding.view}`} {...finding} venue={photos.find((p) => p.team_name === finding.teamName)?.venue ?? ''} onClose={() => setFinding(null)} />}
    <Dialog open={!!editing} onOpenChange={(open) => { if (!open && busy !== 'upload') setEditing(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing?.teamName} · {editing?.view} photo</DialogTitle></DialogHeader>
      <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (!editing) return; const form = new FormData(e.currentTarget); form.set('teamName', editing.teamName); form.set('view', editing.view); setBusy('upload'); try { await preparePhotoUpload(form); await upload({ data: form }); setEditing(null); clearPhotoMetadataCache(); await qc.invalidateQueries(); toast.success('Photo saved'); } catch (error) { toast.error(error instanceof Error ? error.message : "Couldn't upload photo"); } finally { setBusy(''); } }}>
        <label className="grid gap-1 text-sm">Photo<Input name="file" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
        <label className="grid gap-1 text-sm">Photographer credit<Input name="credit" required maxLength={300} /></label>
        <label className="grid gap-1 text-sm">Venue<Input name="venue" defaultValue={photos.find((p) => p.team_name === editing?.teamName)?.venue ?? ''} required maxLength={200} /></label>
        <label className="grid gap-1 text-sm">License<select name="license" className="h-9 rounded-md border bg-background px-3"><option>Own photo</option><option>CC BY 4.0</option><option>CC BY-SA 4.0</option><option>CC0 1.0</option><option>Public domain</option></select></label>
        <label className="grid gap-1 text-sm">Original source link<Input name="source" type="url" placeholder="https://" /></label>
        <label className="grid gap-1 text-sm">License link<Input name="licenseUrl" type="url" placeholder="https://" /></label>
        <label className="flex items-start gap-2 text-sm text-muted-foreground"><input type="checkbox" required className="mt-1" />I have permission to publish this photo under the selected license.</label>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" disabled={busy === 'upload'} onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" disabled={busy === 'upload'}><Upload />{busy === 'upload' ? 'Saving…' : 'Save photo'}</Button></div>
      </form>
    </DialogContent></Dialog>
  </section>;
}
function DefaultPreview({ leagueId, label }: { leagueId: number; label: string }) {
  const photo = defaultInteriorPhoto(leagueId);
  return <><div className="flex aspect-video items-center justify-center overflow-hidden rounded-md bg-muted">{photo ? <img src={photo.url} srcSet={photo.srcSet} sizes="(min-width: 768px) 500px, 90vw" alt={label} loading="lazy" className="h-full w-full object-cover" /> : <ImageIcon className="size-8 text-muted-foreground" />}</div><p className="mt-2 text-xs text-muted-foreground">Sport default</p></>;
}
function PhotoPreview({ photo, label, colors = null, teamName = '', leagueId = null, venue = '' }: { photo: Pick<Photo, 'storage_path' | 'credit' | 'license' | 'source' | 'license_url'> | null; label: string; colors?: TeamColors | null; teamName?: string; leagueId?: number | null; venue?: string }) {
  return <><div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-md bg-muted">{photo?.storage_path ? <img src={photoSizeUrl(storedPhotoUrl(photo.storage_path), 480)} srcSet={photoSrcSet(storedPhotoUrl(photo.storage_path))} sizes="(min-width: 768px) 500px, 90vw" alt={label} loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <ImageIcon className="size-8 text-muted-foreground" />}{colors && <><GroupHeaderOverlay colors={colors} /><div className="absolute inset-x-0 bottom-3 px-3"><GroupHeading teamName={teamName} detail={venue || null} leagueId={leagueId} colors={colors} compact /></div></>}</div>{photo && <p className="mt-2 break-words text-xs text-muted-foreground">{photo.source ? <a href={photo.source} target="_blank" rel="noreferrer" className="underline">{photo.credit}</a> : photo.credit} · {photo.license_url ? <a href={photo.license_url} target="_blank" rel="noreferrer" className="underline">{photo.license}</a> : photo.license}</p>}</>;
}