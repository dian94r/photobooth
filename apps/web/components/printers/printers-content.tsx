'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Printer, RefreshCw, AlertCircle, AlertTriangle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationData } from '@/components/layout/navigation-feedback';
import { formatRelativeTime } from '@/lib/format';
import { SYSTEM_DEFAULTS } from '@photobooth/shared';

interface DeviceRow {
  id: string;
  name: string;
  model: string | null;
  status: string;
  capabilities: Record<string, unknown>;
  created_at: string;
  last_seen_at?: string | null;
  reported_status?: string;
  status_source?: string;
}

interface StationRow {
  id: string;
  name: string;
  printer_id: string | null;
  status: string;
}

type LoadState = 'loading' | 'loaded' | 'error';

export function PrintersContent() {
  const [printers, setPrinters] = useState<DeviceRow[]>([]);
  const [stations, setStations] = useState<StationRow[]>([]);
  const [state, setState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  useNavigationData({ loading: state === 'loading', error, hasData: printers.length > 0 || state === 'loaded' });
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 5000); return () => window.clearInterval(timer); }, []);

  const stationPrinterMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of stations) {
      if (s.printer_id) map.set(s.printer_id, s.name);
    }
    return map;
  }, [stations]);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setState('loading');
    setError(null);
    try {
      const [printersRes, stationsRes] = await Promise.all([
        fetch('/api/devices?type=PRINTER', { signal, cache: 'no-store' }),
        fetch('/api/stations', { signal, cache: 'no-store' }),
      ]);
      const printersResult = await printersRes.json();
      const stationsResult = await stationsRes.json();
      if (!printersRes.ok) throw new Error(printersResult.error || 'Gagal memuat printers.');
       if (!stationsRes.ok) throw new Error(stationsResult.error || 'Gagal memuat station assignments.');
      if (signal?.aborted) return;
      setPrinters(printersResult.devices ?? []);
      setStations(stationsResult.stations ?? []);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Printers</h1>
          <p className="text-sm text-foreground-secondary">
            Status dan manajemen printer photobooth.
          </p>
        </div>
        <Button variant="secondary" disabled={state === 'loading'} onClick={() => setRetryKey((k) => k + 1)}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      <p className="text-sm text-foreground-secondary">Remote test printing and diagnostics are unavailable. Check the printer and local print service on the booth computer. Database reports are not a live connection check.</p>
      {state === 'loading' && !printers.length && <DashboardSkeleton variant="devices" />}

      {state === 'error' && (
        <Card className="flex items-center justify-between border-error/20 bg-error/5 p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-error" />
            <div>
              <p className="font-semibold text-foreground">Gagal memuat printers</p>
              <p className="text-sm text-foreground-secondary">{error}</p>
            </div>
          </div>
          <Button variant="secondary" onClick={() => setRetryKey((k) => k + 1)}>
            <RefreshCw className="mr-2 h-4 w-4" />
            TRY AGAIN
          </Button>
        </Card>
      )}

      {(state === 'loaded' || printers.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {printers.length === 0 ? (
            <Card className="flex flex-col items-center gap-4 py-16 text-center col-span-full">
              <Printer className="h-10 w-10 text-foreground-muted" />
              <p className="font-semibold text-foreground">No printers registered</p>
              <p className="text-sm text-foreground-secondary">No printer records have been reported for this tenant.</p>
            </Card>
          ) : (
            printers.map((printer) => {
              const stationName = stationPrinterMap.get(printer.id);
              const seen = printer.last_seen_at ? new Date(printer.last_seen_at).getTime() : NaN;
              const freshness = !Number.isFinite(seen) ? 'UNKNOWN' : now - seen > SYSTEM_DEFAULTS.HEARTBEAT_TIMEOUT_MS ? 'OFFLINE' : printer.status;
              const reportedStatus = printer.reported_status || printer.status;
              const needsAttention = reportedStatus === 'PAPER_OUT' || reportedStatus === 'ERROR';

              const paperLevel = printer.capabilities?.paper_level as number | undefined;
              const ribbonLevel = printer.capabilities?.ribbon_level as number | undefined;

              return (
                <Card key={printer.id} className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-muted">
                        <Printer className="h-6 w-6 text-foreground-secondary" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-foreground">{printer.name}</h3>
                        <p className="text-xs text-foreground-muted font-mono">{printer.model || 'Unknown model'}</p>
                      </div>
                    </div>
                    <StatusBadge status={freshness} />
                  </div>

                  <div className="mt-4 space-y-2 text-sm">
                    {stationName && (
                      <div className="flex items-center justify-between text-foreground-secondary">
                        <span>Assigned to</span>
                        <span className="font-medium">{stationName}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-foreground-secondary">
                      <span>Reported status</span>
                      <span className="font-medium">{reportedStatus}</span>
                    </div>
                    {typeof paperLevel === 'number' && Number.isFinite(paperLevel) && (
                      <div className="flex items-center justify-between text-foreground-secondary">
                        <span>Paper</span>
                        <span className="font-medium">{paperLevel}%</span>
                      </div>
                    )}
                    {typeof ribbonLevel === 'number' && Number.isFinite(ribbonLevel) && (
                      <div className="flex items-center justify-between text-foreground-secondary">
                        <span>Ribbon</span>
                        <span className="font-medium">{ribbonLevel}%</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-foreground-secondary">
                      <span>{printer.status_source === 'STATION_HEARTBEAT_ONLY' ? 'Station heartbeat' : 'Last seen'}</span>
                      <span className="font-medium">{Number.isFinite(seen) ? formatRelativeTime(printer.last_seen_at!) : 'Unknown (no heartbeat)'}</span>
                    </div>
                  </div>

                  {freshness === 'OFFLINE' && <p className="mt-3 text-xs text-warning">The last heartbeat is stale; reported status and supply levels may be outdated.</p>}
                  {printer.status_source === 'STATION_HEARTBEAT_ONLY' && <p className="mt-3 text-xs text-foreground-muted">A station heartbeat does not confirm printer readiness. Direct device telemetry is unavailable.</p>}

                  {needsAttention && (
                    <div className="mt-3 p-3 rounded-xl bg-warning/10 border border-warning/20">
                      <p className="text-xs text-warning font-medium flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {reportedStatus === 'PAPER_OUT' ? 'Reported paper/ribbon issue - check supplies locally' : 'Reported printer error - check the local connection'}
                      </p>
                    </div>
                  )}

                  {printer.capabilities && Object.keys(printer.capabilities).length > 0 && (
                    <details className="mt-4">
                      <summary className="text-xs text-foreground-muted cursor-pointer">Capabilities</summary>
                      <pre className="mt-2 text-xs text-foreground-secondary bg-surface-muted p-2 rounded overflow-auto">
                        {JSON.stringify(printer.capabilities, null, 2)}
                      </pre>
                    </details>
                  )}
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
