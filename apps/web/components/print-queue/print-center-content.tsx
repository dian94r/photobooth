'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, AlertCircle, Filter, Search } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { Input } from '@/components/ui/input';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationData } from '@/components/layout/navigation-feedback';
import { formatRelativeTime } from '@/lib/format';

interface PrintJobRow {
  id: string;
  session_id: string;
  station_id: string;
  printer_id: string;
  status: string;
  copies: number;
  retries: number;
  error_message: string | null;
  image_url: string;
  created_at: string;
  updated_at: string;
  session_code: string;
  station_name: string;
  sessions?: { session_code: string } | null;
  stations?: { name: string } | null;
  devices?: { name: string } | null;
}

interface SessionRow {
  id: string;
  session_code: string;
}

interface StationRow {
  id: string;
  name: string;
}

type LoadState = 'loading' | 'loaded' | 'error';
type PrintJobStatus = 'QUEUED' | 'PROCESSING' | 'PRINTING' | 'PRINTED' | 'FAILED' | 'CANCELLED' | 'RETRYING';

const STATUS_OPTIONS: PrintJobStatus[] = ['QUEUED', 'PROCESSING', 'PRINTING', 'PRINTED', 'FAILED', 'CANCELLED', 'RETRYING'];

function PrintJobStatusBadge({ status }: { status: string }) {
  return <StatusBadge status={status} />;
}

export function PrintCenterContent() {
  const [jobs, setJobs] = useState<PrintJobRow[]>([]);
  const [state, setState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PrintJobStatus | 'all'>('all');
  const [retryKey, setRetryKey] = useState(0);
  useNavigationData({ loading: state === 'loading', error, hasData: jobs.length > 0 || state === 'loaded' });

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setState('loading');
    setError(null);
    try {
      const [jobsRes, sessionsRes, stationsRes] = await Promise.all([
        fetch('/api/print-jobs', { signal, cache: 'no-store' }),
        fetch('/api/sessions', { signal, cache: 'no-store' }),
        fetch('/api/stations', { signal, cache: 'no-store' }),
      ]);
      const jobsResult = await jobsRes.json();
      const sessionsResult = await sessionsRes.json();
      const stationsResult = await stationsRes.json();
      if (!jobsRes.ok) throw new Error(jobsResult.error || 'Gagal memuat print jobs.');
      if (!sessionsRes.ok) throw new Error(sessionsResult.error || 'Gagal memuat session names.');
      if (!stationsRes.ok) throw new Error(stationsResult.error || 'Gagal memuat station names.');

      const jobsData: PrintJobRow[] = (jobsResult.print_jobs ?? []).map((job: PrintJobRow) => ({
        ...job,
        session_code: job.sessions?.session_code || (sessionsResult.sessions ?? []).find((s: SessionRow) => s.id === job.session_id)?.session_code || job.session_id?.slice(0, 8) || 'Unknown session',
        station_name: job.stations?.name || (stationsResult.stations ?? []).find((s: StationRow) => s.id === job.station_id)?.name || job.station_id?.slice(0, 8) || 'Unassigned',
      }));
      if (signal?.aborted) return;
      setJobs(jobsData);
      setState('loaded');
    } catch (loadError) {
      if (signal?.aborted) return;
      setError(loadError instanceof Error ? loadError.message : 'Gagal memuat data.');
      setState('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData, retryKey]);

  const filtered = useMemo(() => {
    let result = jobs;
    if (filter !== 'all') result = result.filter((j) => j.status === filter);
    const query = search.trim().toLowerCase();
    if (query) {
      result = result.filter(
        (j) =>
          j.session_code.toLowerCase().includes(query) ||
           (j.devices?.name || j.printer_id || '').toLowerCase().includes(query) ||
          j.station_name.toLowerCase().includes(query),
      );
    }
    return result;
  }, [jobs, filter, search]);

  const stats = useMemo(() => {
    const counts = STATUS_OPTIONS.reduce((acc, status) => {
      acc[status] = jobs.filter((j) => j.status === status).length;
      return acc;
    }, {} as Record<PrintJobStatus, number>);
    return counts;
  }, [jobs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Print Center</h1>
          <p className="text-sm text-foreground-secondary">
            Kelola permintaan cetak dan riwayat print.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" disabled={state === 'loading'} onClick={() => setRetryKey((k) => k + 1)}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
          <Input
            variant="search"
            placeholder="Cari session, printer, atau station..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-foreground-muted" />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as PrintJobStatus | 'all')}
            className="flex h-10 rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
          >
            <option value="all">All Status</option>
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-xs text-foreground-muted">Counts reflect the {jobs.length} most recently loaded jobs, not lifetime totals.</p>
      <p className="text-xs text-foreground-muted">Cloud requests are recorded but automatic Local Agent dispatch is not connected. Retry and cancellation require Local Agent acknowledgement and are unavailable remotely. Use the session detail for an audited reprint after checking that no physical print occurred.</p>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
        {STATUS_OPTIONS.map((status) => (
          <Card key={status} className="p-4 text-center">
            <div className="text-lg font-bold text-foreground">{state === 'loaded' || jobs.length > 0 ? stats[status] : '...'}</div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-foreground-muted">{status}</div>
          </Card>
        ))}
      </div>

      {state === 'loading' && !jobs.length && <DashboardSkeleton variant="table" />}

      {state === 'error' && (
        <Card className="flex items-center justify-between border-error/20 bg-error/5 p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-error" />
            <div>
              <p className="font-semibold text-foreground">Gagal memuat print queue</p>
              <p className="text-sm text-foreground-secondary">{error}</p>
            </div>
          </div>
          <Button variant="secondary" onClick={() => setRetryKey((k) => k + 1)}>
            <RefreshCw className="mr-2 h-4 w-4" />
            TRY AGAIN
          </Button>
        </Card>
      )}

      {(state === 'loaded' || jobs.length > 0) && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/40">
                <tr className="text-xs uppercase tracking-wider text-foreground-muted">
                  <th className="px-5 py-3 font-semibold">Print Job</th>
                  <th className="px-5 py-3 font-semibold">Session</th>
                  <th className="px-5 py-3 font-semibold">Station</th>
                  <th className="px-5 py-3 font-semibold">Printer</th>
                  <th className="px-5 py-3 font-semibold">Copies</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Retries</th>
                  <th className="px-5 py-3 font-semibold">Error</th>
                  <th className="px-5 py-3 font-semibold">Created</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr><td colSpan={10} className="py-10 text-center text-sm text-foreground-muted">No print jobs found.</td></tr>
                ) : (
                  filtered.map((job) => (
                    <tr key={job.id} className="hover:bg-surface-muted/30">
                      <td className="px-5 py-3 font-mono text-xs text-foreground">{job.id.slice(0, 8)}…</td>
                      <td className="px-5 py-3">
                        <Link href={`/dashboard/sessions/${job.session_id}`} className="font-mono text-xs text-primary hover:underline">
                          {job.session_code}
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-foreground-secondary">{job.station_name}</td>
                       <td className="px-5 py-3 text-foreground-secondary text-xs">{job.devices?.name || job.printer_id || 'Unassigned'}</td>
                      <td className="px-5 py-3 text-foreground">{job.copies}</td>
                      <td className="px-5 py-3"><PrintJobStatusBadge status={job.status} /></td>
                      <td className="px-5 py-3 text-foreground">{job.retries}</td>
                      <td className="px-5 py-3 text-xs text-foreground-secondary max-w-xs truncate">{job.error_message || '—'}</td>
                      <td className="px-5 py-3 text-xs text-foreground-muted">{formatRelativeTime(job.created_at)}</td>
                      <td className="px-5 py-3 text-right">
                        <Link href={`/dashboard/sessions/${job.session_id}`} className="text-xs font-medium text-primary hover:underline">Details / Reprint</Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
