import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Search, ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { searchStadiumPhotos, chooseStadiumPhoto } from '@/lib/stadium-photo-admin.functions';
import { clearPhotoMetadataCache, stadiumImageUrl } from '@/lib/stadium-photo-cache';
import type { PhotoView } from '@/lib/stadium-photo-library';
type Result = Awaited<ReturnType<typeof searchStadiumPhotos>>['results'][number];
export function AdminPhotoSearch({ teamName, view, venue, onClose }: { teamName: string; view: PhotoView; venue: string; onClose: () => void }) {
  const search = useServerFn(searchStadiumPhotos), choose = useServerFn(chooseStadiumPhoto), qc = useQueryClient();
  const [text, setText] = useState(`${venue || teamName} ${view}`);
  const [submitted, setSubmitted] = useState(''), [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<Result | null>(null), [saving, setSaving] = useState(false);
  const [venueName, setVenueName] = useState(venue);
  const query = useQuery({ queryKey: ['admin-photo-search', submitted, offset], queryFn: () => search({ data: { query: submitted, offset } }), enabled: !!submitted, staleTime: 300000 });
  async function save() {
    if (!selected || !venueName.trim()) return;
    setSaving(true);
    try { await choose({ data: { teamName, view, title: selected.title, venue: venueName } }); clearPhotoMetadataCache(); await qc.invalidateQueries({ predicate: (q) => /stadium|photo/.test(JSON.stringify(q.queryKey)) }); toast.success('Photo saved'); onClose(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save photo"); }
    finally { setSaving(false); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}><DialogContent className="w-[calc(100%-2rem)] max-w-5xl max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{teamName} · {view} photo</DialogTitle></DialogHeader>
    {selected ? <div className="grid gap-4">
      <Button className="justify-self-start" variant="ghost" disabled={saving} onClick={() => setSelected(null)}><ArrowLeft />Search results</Button>
      <img src={stadiumImageUrl(selected.url)} alt={selected.title.replace(/^File:/, '')} className="max-h-[45dvh] w-full rounded-md object-contain bg-muted" />
      <p className="break-words text-sm">{selected.title.replace(/^File:/, '')}</p><Credit photo={selected} />
      <label className="grid gap-1 text-sm">Venue<Input value={venueName} onChange={(e) => setVenueName(e.target.value)} maxLength={200} required /></label>
      <p className="text-sm text-muted-foreground">Replace the current {view} photo for {teamName}?</p>
      <div className="flex justify-end gap-2"><Button variant="ghost" disabled={saving} onClick={() => setSelected(null)}>Cancel</Button><Button disabled={saving || !venueName.trim()} onClick={() => void save()}>{saving ? <Loader2 className="animate-spin" /> : <Check />}{saving ? 'Saving…' : 'Use this photo'}</Button></div>
    </div> : <>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim().length < 2) return; setOffset(0); setSubmitted(text.trim()); }}><Input aria-label="Search Wikimedia photos" value={text} onChange={(e) => setText(e.target.value)} placeholder="Venue or photo keywords" maxLength={200} minLength={2} required /><Button type="submit" disabled={query.isFetching}><Search />Search</Button></form>
      {query.isFetching && <p role="status" className="flex items-center gap-2 py-5 text-muted-foreground"><Loader2 className="size-4 animate-spin" />Searching Wikimedia Commons…</p>}
      {query.isError && <div className="py-4"><p className="text-destructive">Couldn't search photos.</p><Button className="mt-2" variant="outline" onClick={() => void query.refetch()}>Try again</Button></div>}
      {!query.isFetching && query.data && <><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{query.data.results.map((photo) => <article key={photo.title} className="min-w-0 overflow-hidden rounded-lg border bg-card"><img src={stadiumImageUrl(photo.url)} alt={photo.title.replace(/^File:/, '')} loading="lazy" className="aspect-video w-full object-cover" /><div className="grid gap-2 p-3"><p className="line-clamp-2 break-words text-sm font-medium">{photo.title.replace(/^File:/, '')}</p><Credit photo={photo} /><Button size="sm" variant="outline" onClick={() => setSelected(photo)}>Preview photo</Button></div></article>)}</div>
        {!query.data.results.length && <p className="py-6 text-muted-foreground">No reusable landscape photos on this page. Try different keywords or the next page.</p>}
        <div className="flex justify-between gap-3"><Button variant="ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 24))}><ArrowLeft />Previous</Button><Button variant="ghost" disabled={query.data.nextOffset === null || query.data.nextOffset > 1000} onClick={() => { if (query.data?.nextOffset !== null && query.data?.nextOffset !== undefined) setOffset(query.data.nextOffset); }}>Next<ArrowRight /></Button></div>
      </>}
    </>}
  </DialogContent></Dialog>;
}
function Credit({ photo }: { photo: Result }) { return <p className="break-words text-xs text-muted-foreground"><a href={photo.source} target="_blank" rel="noreferrer" className="underline">{photo.credit}</a> · <a href={photo.licenseUrl || photo.source} target="_blank" rel="noreferrer" className="underline">{photo.license}</a></p>; }
