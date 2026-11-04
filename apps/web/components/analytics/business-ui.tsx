'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';

export function useRemote<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [settledKey, setSettledKey] = useState('');
  const [dataUrl, setDataUrl] = useState('');
  const key = `${revision}:${url}`;
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    fetch(url, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || 'Unable to load records');
        return body as T;
      })
      .then(body => { if (!controller.signal.aborted) { setData(body); setDataUrl(url); } })
      .catch(error => { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Unable to load records'); })
      .finally(() => { if (!controller.signal.aborted) { setSettledKey(key); setLoading(false); } });
    return () => controller.abort();
  }, [url, key]);
  const current = settledKey === key;
  return { data: dataUrl === url ? data : null, error: current ? error : '', loading: loading || !current, reload: () => setRevision(value => value + 1) };
}

export async function request(url: string, method: string, payload: unknown) {
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Action failed');
  return body;
}

export function LoadState({ loading, error, empty, reload, noun }: { loading: boolean; error: string; empty: boolean; reload: () => void; noun: string }) {
  if (loading) return <DashboardSkeleton variant={noun === 'analytics' ? 'analytics' : noun === 'gallery' ? 'detail' : 'table'} />;
  if (error) return <div role="alert" className="rounded-2xl border border-error/30 bg-surface p-6"><p className="mb-3 text-error">{error}</p><Button variant="outline" onClick={reload}>Try again</Button></div>;
  if (empty) return <div className="rounded-2xl border border-border bg-surface p-8 text-muted-foreground">No {noun} match these filters.</div>;
  return null;
}

export function Pagination({ page, total, limit, busy, onPage }: { page: number; total: number; limit: number; busy: boolean; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  useEffect(() => { if (!busy && page > pages) onPage(pages); }, [busy, page, pages, onPage]);
  return <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">{total.toLocaleString()} records | Page {page} of {pages}</span><div className="flex gap-2"><Button variant="outline" disabled={busy || page <= 1} onClick={() => onPage(page - 1)}>Previous</Button><Button variant="outline" disabled={busy || page >= pages} onClick={() => onPage(page + 1)}>Next</Button></div></div>;
}

export const fieldClass = 'w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

export function EventFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [page, setPage] = useState(1); const [search, setSearch] = useState(''); const [term, setTerm] = useState(''); const [selectedName, setSelectedName] = useState('');
  const { data, error, loading, reload } = useRemote<{ events: { id: string; name: string }[]; total: number }>(`/api/events?page=${page}&page_size=25&search=${encodeURIComponent(term)}`);
  return <div className="min-w-0 space-y-2 text-sm"><label className="block">Event<select className={fieldClass} value={value} onChange={event => { setSelectedName(data?.events.find(row => row.id === event.target.value)?.name ?? ''); onChange(event.target.value); }}><option value="">All events</option>{value && !data?.events.some(event => event.id === value) && <option value={value}>{selectedName || 'Selected event'}</option>}{data?.events.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}</select></label><div className="flex gap-1"><input aria-label="Search event choices" className={fieldClass} maxLength={100} placeholder="Find event" value={search} onChange={event => setSearch(event.target.value)} /><Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => { setPage(1); setTerm(search.trim()); }}>Find</Button></div><div className="flex items-center gap-2 text-xs"><Button type="button" variant="ghost" size="sm" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Previous events</Button><span>{loading ? 'Loading...' : `Page ${page}`}</span><Button type="button" variant="ghost" size="sm" disabled={loading || !data || page * 25 >= data.total} onClick={() => setPage(page + 1)}>Next events</Button></div>{error && <div role="alert" className="text-error">Event choices unavailable. <Button type="button" variant="ghost" size="sm" onClick={reload}>Retry</Button></div>}</div>;
}

export function timestamp(value: string | null) { return value ? new Date(value).toLocaleString() : 'Not set'; }

export function utcDateRange(from: string, through: string) {
  return { from: new Date(`${from}T00:00:00Z`).toISOString(), to: new Date(Date.parse(`${through}T00:00:00Z`) + 86400000).toISOString() };
}

export function downloadCsv(name: string, rows: unknown[][]) {
  // Prefix spreadsheet formulas even inside quoted CSV cells.
  const csv = rows.map(row => row.map(value => {
    const text = String(value ?? '');
    return `"${/^[\s]*[=+@-]/.test(text) ? "'" : ''}${text.replace(/"/g, '""')}"`;
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url);
}
