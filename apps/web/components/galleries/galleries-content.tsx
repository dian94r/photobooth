'use client';
import { useNavigationData } from '@/components/layout/navigation-feedback';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { EventFilter, fieldClass, LoadState, Pagination, timestamp, useRemote } from '@/components/analytics/business-ui';

export type GalleryToken = { id: string; token: string; expires_at: string; is_revoked: boolean; created_at: string; access_count: number };
export type Gallery = { id: string; session_code: string; event_id: string; session_status: string; status: string; created_at: string; token: GalleryToken | null; photo_count: number };
export function tokenState(token: GalleryToken | null, now: number) { return !token ? 'UNISSUED' : token.is_revoked ? 'REVOKED' : !Number.isFinite(Date.parse(token.expires_at)) || Date.parse(token.expires_at) <= now ? 'EXPIRED' : 'ACTIVE'; }
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  return now;
}

export function GalleriesContent() {
  const [filters, setFilters] = useState({ search: '', event_id: '', status: '' });
  const [query, setQuery] = useState(''); const [page, setPage] = useState(1);
  const now = useNow();
  const { data, loading, error, reload } = useRemote<{ galleries: Gallery[]; total: number }>(`/api/galleries?page=${page}&page_size=20${query ? `&${query}` : ''}`);
  useNavigationData({ loading, error, hasData: data !== null });
  return <div className="space-y-6">
    <header><h1 className="text-2xl font-bold">Galleries &amp; QR</h1><p className="mt-1 text-sm text-muted-foreground">Manage private session galleries and revocable public links. Only confirmed FINAL photos can be shared.</p></header>
    <form className="grid items-end gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={event => {
      event.preventDefault(); const params = new URLSearchParams(); Object.entries(filters).forEach(([key, value]) => { if (value.trim()) params.set(key, value.trim()); }); setPage(1); setQuery(params.toString());
    }}>
      <label className="text-sm">Search sessions<input maxLength={100} className={fieldClass} value={filters.search} onChange={event => setFilters({ ...filters, search: event.target.value })} placeholder="Session code" /></label>
      <EventFilter value={filters.event_id} onChange={event_id => setFilters({ ...filters, event_id })} />
      <label className="text-sm">Latest link state<select className={fieldClass} value={filters.status} onChange={event => setFilters({ ...filters, status: event.target.value })}><option value="">All states</option>{['ACTIVE', 'EXPIRED', 'REVOKED', 'UNISSUED'].map(state => <option key={state} value={state}>{state === 'UNISSUED' ? 'Not issued' : state}</option>)}</select></label>
      <Button type="submit" disabled={loading}>Apply filters</Button>
    </form>
    <LoadState loading={loading && !data} error={error} empty={!!data && !data.galleries.length} reload={reload} noun="galleries" />
    {!!data?.galleries.length && <div className="overflow-x-auto rounded-2xl border border-border bg-surface"><table className="w-full text-left text-sm"><caption className="sr-only">Sessions and their latest gallery link state</caption><thead><tr>{['Session', 'Gallery', 'Latest link', 'Expiry', 'Actions'].map(label => <th key={label} className="p-4">{label}</th>)}</tr></thead><tbody>{data.galleries.map(gallery => <tr key={gallery.id} className="border-t border-border"><td className="p-4"><Link className="font-medium text-primary underline" href={`/dashboard/sessions/${gallery.id}`}>{gallery.session_code}</Link></td><td className="p-4">{gallery.photo_count} confirmed FINAL {gallery.photo_count === 1 ? 'photo' : 'photos'}<p className="text-xs text-muted-foreground">Session: {gallery.session_status}</p></td><td className="p-4"><span className="rounded-lg border border-border px-2 py-1 text-xs">{tokenState(gallery.token, now) === 'UNISSUED' ? 'NOT ISSUED' : tokenState(gallery.token, now)}</span></td><td className="whitespace-nowrap p-4">{timestamp(gallery.token?.expires_at ?? null)}</td><td className="p-4"><Link href={`/dashboard/galleries/${gallery.id}`} className="font-medium text-primary underline">Manage gallery</Link></td></tr>)}</tbody></table></div>}
    {data && <Pagination page={page} total={data.total} limit={20} busy={loading} onPage={setPage} />}
    <Button variant="outline" onClick={reload} disabled={loading}>Refresh galleries</Button>
  </div>;
}
