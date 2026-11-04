'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Camera, RefreshCw, AlertCircle } from 'lucide-react';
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
  camera_id: string | null;
  status: string;
}

type LoadState = 'loading' | 'loaded' | 'error';

export function CamerasContent() {
  const [cameras, setCameras] = useState<DeviceRow[]>([]);
  const [stations, setStations] = useState<StationRow[]>([]);
  const [state, setState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  useNavigationData({ loading: state === 'loading', error, hasData: cameras.length > 0 || state === 'loaded' });
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 5000); return () => window.clearInterval(timer); }, []);

  const stationCameraMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of stations) {
      if (s.camera_id) map.set(s.camera_id, s.name);
    }
    return map;
  }, [stations]);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setState('loading');
    setError(null);
    try {
      const [camerasRes, stationsRes] = await Promise.all([
        fetch('/api/devices?type=CAMERA', { signal, cache: 'no-store' }),
        fetch('/api/stations', { signal, cache: 'no-store' }),
      ]);
      const camerasResult = await camerasRes.json();
      const stationsResult = await stationsRes.json();
      if (!camerasRes.ok) throw new Error(camerasResult.error || 'Gagal memuat cameras.');
      if (!stationsRes.ok) throw new Error(stationsResult.error || 'Gagal memuat station assignments.');
      if (signal?.aborted) return;
      setCameras(camerasResult.devices ?? []);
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
          <h1 className="text-2xl font-bold text-foreground">Cameras</h1>
          <p className="text-sm text-foreground-secondary">
            Status dan manajemen kamera photobooth.
          </p>
        </div>
        <Button variant="secondary" disabled={state === 'loading'} onClick={() => setRetryKey((k) => k + 1)}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      <p className="text-sm text-foreground-secondary">Remote test and reconnect are unavailable. Check the camera connection on the booth computer. Database reports are not a live connection check.</p>
      {state === 'loading' && !cameras.length && <DashboardSkeleton variant="devices" />}

      {state === 'error' && (
        <Card className="flex items-center justify-between border-error/20 bg-error/5 p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-error" />
            <div>
              <p className="font-semibold text-foreground">Gagal memuat cameras</p>
              <p className="text-sm text-foreground-secondary">{error}</p>
            </div>
          </div>
          <Button variant="secondary" onClick={() => setRetryKey((k) => k + 1)}>
            <RefreshCw className="mr-2 h-4 w-4" />
            TRY AGAIN
          </Button>
        </Card>
      )}

      {(state === 'loaded' || cameras.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cameras.length === 0 ? (
            <Card className="flex flex-col items-center gap-4 py-16 text-center col-span-full">
              <Camera className="h-10 w-10 text-foreground-muted" />
              <p className="font-semibold text-foreground">No cameras registered</p>
               <p className="text-sm text-foreground-secondary">No camera records have been reported for this tenant.</p>
            </Card>
          ) : (
            cameras.map((camera) => {
              const stationName = stationCameraMap.get(camera.id);
              const seen = camera.last_seen_at ? new Date(camera.last_seen_at).getTime() : NaN;
              const freshness = !Number.isFinite(seen) ? 'UNKNOWN' : now - seen > SYSTEM_DEFAULTS.HEARTBEAT_TIMEOUT_MS ? 'OFFLINE' : camera.status;

              return (
                <Card key={camera.id} className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-muted">
                        <Camera className="h-6 w-6 text-foreground-secondary" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-foreground">{camera.name}</h3>
                        <p className="text-xs text-foreground-muted font-mono">{camera.model || 'Unknown model'}</p>
                      </div>
                    </div>
                    <StatusBadge status={freshness} />
                  </div>

                  <div className="mt-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between text-foreground-secondary">
                      <span>Reported status</span>
                      <span className="font-medium">{camera.reported_status || camera.status}</span>
                    </div>
                    {stationName && (
                      <div className="flex items-center justify-between text-foreground-secondary">
                        <span>Assigned to</span>
                        <span className="font-medium">{stationName}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-foreground-secondary">
                      <span>{camera.status_source === 'STATION_HEARTBEAT_ONLY' ? 'Station heartbeat' : 'Last seen'}</span>
                      <span className="font-medium">
                         {Number.isFinite(seen) ? formatRelativeTime(camera.last_seen_at!) : 'Unknown (no heartbeat)'}
                      </span>
                    </div>
                  </div>

                  {freshness === 'OFFLINE' && <p className="mt-3 text-xs text-warning">The last heartbeat is stale; reported status may no longer reflect the camera.</p>}
                  {camera.status_source === 'STATION_HEARTBEAT_ONLY' && <p className="mt-3 text-xs text-foreground-muted">A station heartbeat does not confirm camera readiness. Direct device telemetry is unavailable.</p>}

                  {camera.capabilities && Object.keys(camera.capabilities).length > 0 && (
                    <details className="mt-4">
                      <summary className="text-xs text-foreground-muted cursor-pointer">Capabilities</summary>
                      <pre className="mt-2 text-xs text-foreground-secondary bg-surface-muted p-2 rounded overflow-auto">
                        {JSON.stringify(camera.capabilities, null, 2)}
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
