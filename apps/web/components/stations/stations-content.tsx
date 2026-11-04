'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Building2, Plus, RefreshCw, Search, AlertCircle, Edit } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog } from '@/components/ui/dialog';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationData } from '@/components/layout/navigation-feedback';
import { formatRelativeTime } from '@/lib/format';
import { createStationSchema } from '@photobooth/validation';
import { SYSTEM_DEFAULTS } from '@photobooth/shared';

interface StationRow {
  id: string;
  name: string;
  status: string;
  event_id: string;
  agent_version: string | null;
  last_seen_at: string | null;
  camera_id: string | null;
  printer_id: string | null;
  created_at: string;
}

interface EventRow {
  id: string;
  name: string;
}
interface DeviceRow { id: string; name: string; device_type: string; }

type LoadState = 'loading' | 'loaded' | 'error' | 'empty';

function StationStatusBadge({ status }: { status: string }) {
  return <StatusBadge status={status} />;
}

export function StationsContent({ canManage = false }: { canManage?: boolean }) {
  const [stations, setStations] = useState<StationRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [editing, setEditing] = useState<StationRow | null>(null);
  const [state, setState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  useNavigationData({ loading: state === 'loading', error, hasData: stations.length > 0 || state === 'empty' });
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 5000); return () => window.clearInterval(timer); }, []);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setState('loading');
    setError(null);
    try {
      const [stationsRes, eventsRes, devicesRes] = await Promise.all([
        fetch('/api/stations', { signal, cache: 'no-store' }),
        fetch('/api/events', { signal, cache: 'no-store' }),
        fetch('/api/devices', { signal, cache: 'no-store' }),
      ]);
      const stationsResult = await stationsRes.json();
      const eventsResult = await eventsRes.json();
      const devicesResult = await devicesRes.json();
      if (!stationsRes.ok) throw new Error(stationsResult.error || 'Gagal memuat stations.');
      if (!eventsRes.ok) throw new Error(eventsResult.error || 'Gagal memuat events.');
      if (!devicesRes.ok) throw new Error(devicesResult.error || 'Gagal memuat devices.');
      if (signal?.aborted) return;
      setDevices(devicesResult.devices ?? []);
      setStations(stationsResult.stations ?? []);
      setEvents(eventsResult.events ?? []);
      setState(stationsResult.stations?.length === 0 ? 'empty' : 'loaded');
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
    const query = search.trim().toLowerCase();
    if (!query) return stations;
    return stations.filter(
      (station) =>
        station.name.toLowerCase().includes(query) ||
        station.id.toLowerCase().includes(query),
    );
  }, [stations, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Stations</h1>
          <p className="text-sm text-foreground-secondary">
            Kelola station photobooth Anda.
          </p>
        </div>
        {canManage && <Button disabled={state === 'loading' || state === 'error'} onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" />
          Add Station
        </Button>}
      </div>

      <div className="flex flex-wrap items-center gap-3"><Button variant="secondary" disabled={state === 'loading'} onClick={() => setRetryKey((k) => k + 1)}>Refresh</Button><div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
        <Input
          variant="search"
          placeholder="Cari station..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Cari station"
        />
      </div></div>

      {state === 'loading' && !stations.length && <DashboardSkeleton variant="table" />}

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
            <Building2 className="h-6 w-6 text-foreground-muted" />
          </div>
          <div>
            <p className="font-semibold text-foreground">No stations yet.</p>
            <p className="text-sm text-foreground-secondary">
              Tambah station pertama Anda untuk memulai.
            </p>
          </div>
          {canManage && <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>ADD STATION</Button>}
        </Card>
      )}

      {(state === 'loaded' || stations.length > 0) && (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/40">
                <tr className="text-xs uppercase tracking-wider text-foreground-muted">
                  <th className="px-5 py-3 font-semibold">Station</th>
                  <th className="px-5 py-3 font-semibold">Event</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Camera</th>
                  <th className="px-5 py-3 font-semibold">Printer</th>
                  <th className="px-5 py-3 font-semibold">Agent Version</th>
                  <th className="px-5 py-3 font-semibold">Last Heartbeat</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((station) => (
                  <tr key={station.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-4">
                      <div className="font-medium text-foreground">{station.name}</div>
                    </td>
                    <td className="px-5 py-4 text-foreground-secondary">
                      {events.find((e) => e.id === station.event_id)?.name || '—'}
                    </td>
                    <td className="px-5 py-4">
                      <StationStatusBadge status={!station.last_seen_at ? 'UNKNOWN' : now - Date.parse(station.last_seen_at) > SYSTEM_DEFAULTS.HEARTBEAT_TIMEOUT_MS ? 'OFFLINE' : station.status} />
                    </td>
                    <td className="px-5 py-4 text-foreground-secondary font-mono text-xs">
                      {devices.find((d) => d.id === station.camera_id)?.name || (station.camera_id ? 'Unavailable camera' : 'Not assigned')}
                    </td>
                    <td className="px-5 py-4 text-foreground-secondary font-mono text-xs">
                      {devices.find((d) => d.id === station.printer_id)?.name || (station.printer_id ? 'Unavailable printer' : 'Not assigned')}
                    </td>
                    <td className="px-5 py-4 text-foreground-secondary font-mono text-xs">
                      {station.agent_version || '—'}
                    </td>
                    <td className="px-5 py-4 text-xs text-foreground-muted">
                      {station.last_seen_at ? formatRelativeTime(station.last_seen_at) : 'Never'}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/booth/${encodeURIComponent(station.id)}`}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          OPEN
                        </Link>
                        {canManage && <Button aria-label={`Edit ${station.name}`} variant="ghost" size="sm" onClick={() => { setEditing(station); setDialogOpen(true); }}>
                          <Edit className="h-3.5 w-3.5" />
                        </Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <p className="py-10 text-center text-sm text-foreground-muted">
              Tidak ada station yang cocok dengan pencarian.
            </p>
          )}
        </div>
      )}

      {canManage && <CreateStationDialog
        key={editing?.id || 'new'}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreated={() => setRetryKey((k) => k + 1)}
        events={events}
        devices={devices}
        station={editing}
      />}
    </div>
  );
}

interface CreateStationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
  events: EventRow[];
  devices: DeviceRow[];
  station: StationRow | null;
}

function CreateStationDialog({
  open,
  onOpenChange,
  onCreated,
  events,
  devices,
  station,
}: CreateStationDialogProps) {
  const [name, setName] = useState(station?.name || '');
  const [eventId, setEventId] = useState(station?.event_id || '');
  const [cameraId, setCameraId] = useState(station?.camera_id || '');
  const [printerId, setPrinterId] = useState(station?.printer_id || '');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(station?.name || '');
    setEventId(station?.event_id || '');
    setCameraId(station?.camera_id || '');
    setPrinterId(station?.printer_id || '');
    setFormError(null);
  }, [open, station]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (name.trim().length < 2) {
      setFormError('Nama station minimal 2 karakter.');
      return;
    }
    if (!eventId) {
      setFormError('Event wajib dipilih.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = createStationSchema.parse({ name: name.trim(), event_id: eventId, camera_id: cameraId || null, printer_id: printerId || null });
      const response = await fetch(station ? `/api/stations/${station.id}` : '/api/stations', {
        method: station ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Gagal membuat station.');
      onOpenChange(false);
      onCreated();
    } catch (submitError) {
      setFormError(
        submitError instanceof Error ? submitError.message : 'Gagal membuat station.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => { if (!submitting) onOpenChange(value); }}
      title={station ? 'Edit Station' : 'Add Station'}
      description="Assign an event and registered camera/printer. Status is reported by the booth, not manually set."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-lg border border-error/20 bg-error/10 px-3 py-2 text-sm text-error">
            {formError}
          </div>
        )}

        <div>
          <Label htmlFor="station-name">Station Name</Label>
          <Input
            id="station-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Booth A"
            required
          />
        </div>

        <div>
          <Label htmlFor="station-event">Event</Label>
          <select
            id="station-event"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="w-full rounded-xl border border-border bg-input px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            required
          >
            <option value="">Select event...</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>{event.name}</option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor="station-camera">Camera (optional)</Label>
          <select id="station-camera" value={cameraId} onChange={(e) => setCameraId(e.target.value)} className="w-full rounded-xl border border-border bg-input px-3 py-2 text-sm"><option value="">Not assigned</option>{devices.filter((d) => d.device_type === 'CAMERA').map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        </div>

        <div>
          <Label htmlFor="station-printer">Printer (optional)</Label>
          <select id="station-printer" value={printerId} onChange={(e) => setPrinterId(e.target.value)} className="w-full rounded-xl border border-border bg-input px-3 py-2 text-sm"><option value="">Not assigned</option>{devices.filter((d) => d.device_type === 'PRINTER').map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : station ? 'Save Changes' : 'Add Station'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
