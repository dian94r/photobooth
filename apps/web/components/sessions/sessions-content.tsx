'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { PlaySquare, Search, RefreshCw, AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { Input } from '@/components/ui/input';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationData } from '@/components/layout/navigation-feedback';
import { formatRelativeTime } from '@/lib/format';
import { SessionState } from '@photobooth/shared';

interface SessionRow {
  id: string;
  session_code: string;
  customer_name: string | null;
  status: string;
  station_id: string | null;
  event_id: string;
  created_at: string;
  stationName?: string | null;
  events?: { name: string } | null;
}

interface StationRow {
  id: string;
  name: string;
}

type LoadState = 'loading' | 'loaded' | 'error' | 'empty';

export function SessionsContent() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [state, setState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string>('all');
  const [retryKey, setRetryKey] = useState(0);
  useNavigationData({ loading: state === 'loading', error, hasData: sessions.length > 0 || state === 'empty' });

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setState('loading');
    setError(null);
    try {
      const [sessionsRes, stationsRes, eventsRes] = await Promise.all([
        fetch('/api/sessions', { signal, cache: 'no-store' }),
        fetch('/api/stations', { signal, cache: 'no-store' }),
        fetch('/api/events', { signal, cache: 'no-store' }),
      ]);
      const sessionsResult = await sessionsRes.json();
      const stationsResult = await stationsRes.json();
      const eventsResult = await eventsRes.json();
      if (!sessionsRes.ok) {
        throw new Error(sessionsResult.error || 'Gagal memuat sessions.');
      }
      if (!stationsRes.ok) throw new Error(stationsResult.error || 'Gagal memuat stations.');
      if (!eventsRes.ok) throw new Error(eventsResult.error || 'Gagal memuat events.');
      const rows: SessionRow[] = sessionsResult.sessions ?? [];
      if (signal?.aborted) return;
      setSessions(
        rows.map((s: SessionRow) => ({
          ...s,
          events: s.events || (eventsResult.events ?? []).find((event: { id: string; name: string }) => event.id === s.event_id) || null,
          stationName: s.station_id
            ? (stationsResult.stations ?? []).find((st: StationRow) => st.id === s.station_id)
                ?.name || null
            : null,
        })),
      );
      setState(rows.length === 0 ? 'empty' : 'loaded');
    } catch (loadError) {
      if (signal?.aborted) return;
      setError(
        loadError instanceof Error ? loadError.message : 'Gagal memuat data.',
      );
      setState('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData, retryKey]);

  const filtered = useMemo(() => {
    let result = sessions;
    if (filter !== 'all') {
      result = result.filter(
        (s) => s.status.toUpperCase() === filter.toUpperCase(),
      );
    }
    const query = search.trim().toLowerCase();
    if (query) {
      result = result.filter(
        (s) =>
          (s.session_code || '').toLowerCase().includes(query) ||
          (s.customer_name || '').toLowerCase().includes(query) ||
          (s.stationName || '').toLowerCase().includes(query),
      );
    }
    return result;
  }, [sessions, filter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Sessions</h1>
          <p className="text-sm text-foreground-secondary">
            Daftar sesi photobooth yang berjalan dan selesai.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
          <Input
            variant="search"
            placeholder="Cari kode, pelanggan, atau station..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="flex h-10 rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
        >
          <option value="all">All</option>
          {Object.values(SessionState).map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
        <Button
          variant="secondary"
          onClick={() => setRetryKey((k) => k + 1)}
          disabled={state === 'loading'}
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {state === 'loading' && !sessions.length && <DashboardSkeleton variant="table" />}

      {state === 'error' && (
        <Card className="flex items-center justify-between border-error/20 bg-error/5">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-error" />
            <div>
              <p className="font-semibold text-foreground">Something went wrong</p>
              <p className="text-sm text-foreground-secondary">{error}</p>
            </div>
          </div>
          <Button variant="secondary" onClick={() => setRetryKey((k) => k + 1)}>
            <RefreshCw className="mr-2 h-4 w-4" />
            TRY AGAIN
          </Button>
        </Card>
      )}

      {state === 'empty' && (
        <Card className="flex flex-col items-center gap-4 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted">
            <PlaySquare className="h-6 w-6 text-foreground-muted" />
          </div>
          <div>
            <p className="font-semibold text-foreground">No sessions yet.</p>
            <p className="text-sm text-foreground-secondary">
              Mulai sesi photobooth untuk melihat data di sini.
            </p>
          </div>
          <Link
            href="/dashboard/stations"
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-primary to-secondary px-6 py-3 text-sm font-medium text-white shadow-lg shadow-primary/25 transition hover:scale-[0.98]"
          >
            Start a Session
          </Link>
        </Card>
      )}

      {(state === 'loaded' || sessions.length > 0) && (
        <div><p className="mb-3 text-xs text-foreground-muted">Showing {sessions.length} recently loaded sessions. Search and status filters apply to this list.</p><div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/40">
                <tr className="text-xs uppercase tracking-wider text-foreground-muted">
                  <th className="px-5 py-3 font-semibold">Session ID</th>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">Event</th>
                  <th className="px-5 py-3 font-semibold">Station</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Created</th>
                  <th className="px-5 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((session) => (
                  <tr key={session.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-3 font-mono text-xs text-foreground">
                      {session.session_code}
                    </td>
                    <td className="px-5 py-3 text-foreground-secondary">
                      {session.customer_name || 'Guest'}
                    </td>
                    <td className="px-5 py-3 text-foreground-secondary">{session.events?.name || '—'}</td>
                    <td className="px-5 py-3 text-foreground-secondary">
                      {session.stationName || '—'}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={session.status} />
                    </td>
                    <td className="px-5 py-3 text-xs text-foreground-muted">
                      {formatRelativeTime(session.created_at)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/dashboard/sessions/${session.id}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        VIEW
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && state === 'loaded' && (
            <p className="py-10 text-center text-sm text-foreground-muted">
              Tidak ada sesi yang cocok dengan filter.
            </p>
          )}
        </div></div>
      )}
    </div>
  );
}
