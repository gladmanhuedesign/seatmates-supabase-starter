import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { listBusinessLeads } from '@/lib/business.functions';
import { downloadBusinessLeads } from '@/lib/business-leads';
import { Button } from './ui/button';
export function AdminBusinessLeads() {
  const list = useServerFn(listBusinessLeads);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const query = useInfiniteQuery({ queryKey: ['business-leads'], initialPageParam: 0, queryFn: ({ pageParam }) => list({ data: { offset: pageParam } }), getNextPageParam: (last, pages) => last.length === 500 ? pages.length * 500 : undefined });
  if (query.isPending) return <p role="status" className="py-8">Loading business leads…</p>;
  if (query.isError) return <div className="py-8"><p>Couldn’t load business leads.</p><Button onClick={() => void query.refetch()} className="mt-3">Try again</Button></div>;
  const rows = query.data.pages.flat();
  return <section className="pt-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-2xl font-bold">Business leads</h2><p className="mt-2 text-sm text-muted-foreground">{rows.length} leads, newest first</p></div><Button variant="outline" disabled={!rows.length || exporting} onClick={async () => { setExporting(true); setExportError(false); try { const all = []; for (let offset = 0; ; offset += 500) { const batch = await list({ data: { offset } }); all.push(...batch); if (batch.length < 500) break; } downloadBusinessLeads(all); } catch { setExportError(true); } finally { setExporting(false); } }}><Download />{exporting ? 'Preparing…' : 'Export CSV'}</Button></div><ul className="mt-5 space-y-3">{!rows.length && <li className="rounded-xl border bg-card p-5">No business leads yet.</li>}{rows.map(r => <li key={r.id} className="rounded-xl border bg-card p-5"><h3 className="font-bold">{r.company} · {r.name}</h3><p className="mt-1 break-all text-sm text-primary">{r.email}</p><p className="mt-2 text-sm text-muted-foreground">{r.role || 'Role not specified'} · {r.people_count} people · {r.audience}</p><p className="mt-3 whitespace-pre-wrap text-sm">{r.teams_seats}</p>{r.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{r.notes}</p>}<p className="mt-3 font-mono text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</p></li>)}</ul>{exportError && <p role="alert" className="mt-3 text-destructive">Couldn’t export leads. Please try again.</p>}{query.hasNextPage && <Button className="mt-5" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Load older leads</Button>}</section>;
}
