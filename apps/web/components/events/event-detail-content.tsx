'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Building2,
  Palette,
  Image as ImageIcon,
  AlertCircle,
  RefreshCw,
  Edit,
  ChevronDown,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog } from '@/components/ui/dialog';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationData } from '@/components/layout/navigation-feedback';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { formatDateTime, formatRelativeTime } from '@/lib/format';
import { SessionState, SYSTEM_DEFAULTS } from '@photobooth/shared';
import { updateEventSchema } from '@photobooth/validation';

interface StationRow {
  id: string;
  name: string;
  status: string;
  agent_version: string | null;
  last_seen_at: string | null;
  camera_id: string | null;
  printer_id: string | null;
}

interface SessionRow {
  id: string;
  session_code: string;
  customer_name: string | null;
  status: string;
  station_id: string | null;
  template_id: string | null;
  total_photos: number;
  completed_photos: number;
  created_at: string;
}

interface TemplateRow {
  id: string;
  name: string;
  canvas_width: number;
  canvas_height: number;
  dpi: number;
  preview_url: string | null;
}

interface AuditLogRow {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  actor_email: string | null;
  payload: Record<string, unknown>;
  created_at: string;
}

interface EventData {
  id: string;
  name: string;
  code: string;
  description: string | null;
  start_date: string;
  end_date: string;
  is_active: boolean;
  retention_days: number;
  created_at: string;
  updated_at: string;
}

interface EventDetailContentProps {
  eventId: string;
  canManage?: boolean;
}

function formatEventStatus(event: EventData): { label: string; variant: 'success' | 'warning' | 'error' | 'info' } {
  const now = Date.now();
  const start = new Date(event.start_date).getTime();
  const end = new Date(event.end_date).getTime();

  if (!event.is_active) return { label: 'INACTIVE', variant: 'warning' };
  if (now < start) return { label: 'SCHEDULED', variant: 'info' };
  if (now > end) return { label: 'COMPLETED', variant: 'warning' };
  return { label: 'ACTIVE', variant: 'success' };
}

function SessionStatusBadge({ status }: { status: string }) {
  return <StatusBadge status={status} />;
}

function StationStatusBadge({ status }: { status: string }) {
  return <StatusBadge status={status} />;
}

function OverviewTab({ event, stations, auditLogs, now }: { event: EventData; stations: StationRow[]; auditLogs: AuditLogRow[]; now: number }) {
  const status = formatEventStatus(event);
  const readyStations = stations.filter((s) => s.status === 'READY' && s.last_seen_at && now - new Date(s.last_seen_at).getTime() <= SYSTEM_DEFAULTS.HEARTBEAT_TIMEOUT_MS).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-foreground-muted">
            <Calendar className="h-4 w-4 text-primary" />
            <span className="text-xs font-semibold uppercase tracking-wider">Status</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <StatusBadge status={status.label} />
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-foreground-muted">
            <Building2 className="h-4 w-4 text-secondary" />
            <span className="text-xs font-semibold uppercase tracking-wider">Stations</span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-foreground">
            {readyStations} / {stations.length} ready
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-foreground-muted">
            <Calendar className="h-4 w-4 text-warning" />
            <span className="text-xs font-semibold uppercase tracking-wider">Schedule</span>
          </div>
          <div className="mt-2 text-sm text-foreground">
            {formatDateTime(event.start_date)} — {formatDateTime(event.end_date)}
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-foreground-muted">
            <ImageIcon className="h-4 w-4 text-info" />
            <span className="text-xs font-semibold uppercase tracking-wider">Retention</span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-foreground">
            {event.retention_days} days
          </div>
        </Card>
      </div>

      <Card>
        <div className="p-5 border-b border-border">
          <h3 className="font-semibold text-foreground">Description</h3>
        </div>
        <div className="p-5">
          {event.description ? (
            <p className="text-foreground-secondary">{event.description}</p>
          ) : (
            <p className="text-foreground-muted">No description provided.</p>
          )}
        </div>
      </Card>

      <Card>
        <div className="p-5 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Recent Activity</h3>
        </div>
        <div className="p-5">
          {auditLogs.length === 0 ? <p className="text-sm text-foreground-muted">No event audit entries recorded.</p> : <ul className="space-y-3">{auditLogs.map((log) => <li key={log.id} className="border-b border-border pb-3 text-sm"><p className="font-medium">{log.action}</p><p className="text-xs text-foreground-muted">{log.actor_email || 'System'} · {formatDateTime(log.created_at)}</p><pre className="mt-1 whitespace-pre-wrap break-words text-xs text-foreground-secondary">{JSON.stringify(log.payload, null, 2)}</pre></li>)}</ul>}
        </div>
      </Card>
    </div>
  );
}

function SessionsTab({ eventId, stations }: { eventId: string; stations: StationRow[] }) {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const stationMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of stations) map.set(s.id, s.name);
    return map;
  }, [stations]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setState('loading');
      setError(null);
      try {
        const query = new URLSearchParams({ event_id: eventId, limit: '100' });
        if (filter !== 'all') query.set('status', filter);
        const res = await fetch(`/api/sessions?${query}`, { signal: controller.signal, cache: 'no-store' });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || 'Failed to load sessions');
        if (controller.signal.aborted) return;
        setSessions(result.sessions ?? []);
        setState('loaded');
      } catch (e) {
        if (!controller.signal.aborted) { setError(e instanceof Error ? e.message : 'Failed to load sessions'); setState('error'); }
      }
    }
    load();
    return () => controller.abort();
  }, [eventId, filter, retryKey]);

  const filtered = useMemo(() => {
    let result = sessions;
    if (filter !== 'all') result = result.filter((s) => s.status.toUpperCase() === filter.toUpperCase());
    const q = search.trim().toLowerCase();
    if (q) result = result.filter((s) => s.session_code.toLowerCase().includes(q) || (s.customer_name || '').toLowerCase().includes(q));
    return result;
  }, [sessions, filter, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm">
          <Input variant="search" placeholder="Cari session..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="flex h-10 rounded-xl border border-border bg-surface px-3 py-2 text-sm">
          <option value="all">All</option>
          {Object.values(SessionState).map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
      </div>

      <p className="text-xs text-foreground-muted">Search covers up to the 100 most recent sessions matching the selected status, not the full event history.</p>
      {state === 'loading' && <DashboardSkeleton variant="table" />}
      {state === 'error' && <Card className="border-error/20 bg-error/5 p-4" role="alert"><AlertCircle className="h-5 w-5 text-error" /><p className="mt-2">{error}</p><Button variant="secondary" onClick={() => setRetryKey(key => key + 1)}>Try again</Button></Card>}
      {state === 'loaded' && <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/40">
              <tr className="text-xs uppercase tracking-wider text-foreground-muted">
                <th className="px-5 py-3 font-semibold">Session</th>
                <th className="px-5 py-3 font-semibold">Customer</th>
                <th className="px-5 py-3 font-semibold">Station</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Progress</th>
                <th className="px-5 py-3 font-semibold">Created</th>
                <th className="px-5 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-sm text-foreground-muted">No sessions found.</td></tr>
              ) : (
                filtered.map((session) => (
                  <tr key={session.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-3 font-mono text-xs text-foreground">{session.session_code}</td>
                    <td className="px-5 py-3 text-foreground-secondary">{session.customer_name || 'Guest'}</td>
                    <td className="px-5 py-3 text-foreground-secondary">{stationMap.get(session.station_id || '') || '—'}</td>
                    <td className="px-5 py-3"><SessionStatusBadge status={session.status} /></td>
                    <td className="px-5 py-3 text-foreground-secondary">{session.completed_photos}/{session.total_photos}</td>
                    <td className="px-5 py-3 text-xs text-foreground-muted">{formatRelativeTime(session.created_at)}</td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/dashboard/sessions/${session.id}`} className="text-xs font-medium text-primary hover:underline">VIEW</Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>}
    </div>
  );
}

function StationsTab({ stations, now }: { stations: StationRow[]; now: number }) {
  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/40">
              <tr className="text-xs uppercase tracking-wider text-foreground-muted">
                <th className="px-5 py-3 font-semibold">Station</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Camera</th>
                <th className="px-5 py-3 font-semibold">Printer</th>
                <th className="px-5 py-3 font-semibold">Agent Version</th>
                <th className="px-5 py-3 font-semibold">Last Heartbeat</th>
                <th className="px-5 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {stations.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-sm text-foreground-muted">No stations configured for this event.</td></tr>
              ) : (
                stations.map((station) => (
                  <tr key={station.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-3 font-medium text-foreground">{station.name}</td>
                    <td className="px-5 py-3"><StationStatusBadge status={!station.last_seen_at ? 'UNKNOWN' : now - Date.parse(station.last_seen_at) > SYSTEM_DEFAULTS.HEARTBEAT_TIMEOUT_MS ? 'OFFLINE' : station.status} /></td>
                    <td className="px-5 py-3 text-foreground-secondary">{station.camera_id || 'Not assigned'}</td>
                    <td className="px-5 py-3 text-foreground-secondary">{station.printer_id || 'Not assigned'}</td>
                    <td className="px-5 py-3 text-xs text-foreground-muted font-mono">{station.agent_version || '—'}</td>
                    <td className="px-5 py-3 text-xs text-foreground-muted">
                      {station.last_seen_at ? formatRelativeTime(station.last_seen_at) : 'Never'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/booth/${encodeURIComponent(station.id)}`} className="text-xs font-medium text-primary hover:underline">OPEN</Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function TemplatesTab({ templates }: { templates: TemplateRow[] }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-foreground">Available Templates</h3>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {templates.length === 0 ? (
          <Card className="flex flex-col items-center justify-center gap-4 py-12 text-center col-span-full">
            <Palette className="h-10 w-10 text-foreground-muted" />
            <p className="font-semibold text-foreground">No templates yet</p>
            <p className="text-sm text-foreground-secondary">Create your first template to start designing.</p>
          </Card>
        ) : (
          templates.map((template) => (
            <Card key={template.id} className="p-4">
              <div className="aspect-video rounded-xl bg-surface-muted mb-3 flex items-center justify-center">
                {template.preview_url ? (
                  <img src={template.preview_url} alt={template.name} className="max-h-full max-w-full object-contain" />
                ) : (
                  <Palette className="h-8 w-8 text-foreground-muted" />
                )}
              </div>
              <h4 className="font-semibold text-foreground">{template.name}</h4>
              <p className="text-xs text-foreground-muted">{template.canvas_width}×{template.canvas_height} @ {template.dpi} DPI</p>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

function SettingsTab({ event, onSaved }: { event: EventData; onSaved: () => void }) {
  const [editOpen, setEditOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: event.name,
    description: event.description || '',
    retention_days: event.retention_days,
    is_active: event.is_active,
    start_date: event.start_date,
    end_date: event.end_date,
  });

  async function save(changes: Partial<typeof form>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const payload = updateEventSchema.parse(changes);
      const response = await fetch(`/api/events/${event.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to update event.');
      setEditOpen(false);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update event.');
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      <Card>
        <div className="p-5 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Event Settings</h3>
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => { setForm({ name: event.name, description: event.description || '', retention_days: event.retention_days, is_active: event.is_active, start_date: event.start_date, end_date: event.end_date }); setError(null); setEditOpen(true); }}>
            <Edit className="mr-2 h-4 w-4" />
            Edit
          </Button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Event Name</Label>
              <p className="mt-1 text-foreground">{event.name}</p>
            </div>
            <div>
              <Label>Event Code</Label>
              <p className="mt-1 font-mono text-xs text-foreground-secondary">{event.code}</p>
            </div>
            <div>
              <Label>Retention Days</Label>
              <p className="mt-1 text-foreground">{event.retention_days} days</p>
            </div>
            <div>
              <Label>Status</Label>
              <p className="mt-1 text-foreground">{event.is_active ? 'Active' : 'Inactive'}</p>
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <p className="mt-1 text-foreground-secondary">{event.description || '—'}</p>
          </div>
        </div>
      </Card>

      <Card className="p-5 space-y-3"><h3 className="font-semibold">Event Availability</h3><p className="text-sm text-foreground-secondary">Inactive events cannot start new booth sessions. Existing history is retained.</p><Button variant="secondary" disabled={busy} onClick={() => void save({ is_active: !event.is_active })}>{busy ? 'Saving...' : event.is_active ? 'Deactivate Event' : 'Activate Event'}</Button></Card>

      <Dialog open={editOpen} onOpenChange={(open) => { if (!busy) setEditOpen(open); }} title="Edit Event" description="Update event details.">
        <form onSubmit={(e) => { e.preventDefault(); if (form.name.trim().length < 2 || !Number.isInteger(form.retention_days) || form.retention_days < 1 || form.retention_days > 365 || new Date(form.end_date) <= new Date(form.start_date)) { setError('Check event name, retention (1-365 days), and schedule.'); return; } void save({ ...form, name: form.name.trim(), start_date: new Date(form.start_date).toISOString(), end_date: new Date(form.end_date).toISOString() }); }} className="space-y-4">
          {error && <p role="alert" className="text-sm text-error">{error}</p>}
          <div>
            <Label htmlFor="edit-name">Event Name</Label>
            <Input id="edit-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <Label htmlFor="edit-desc">Description</Label>
            <textarea id="edit-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} className="w-full rounded-xl border border-border bg-input px-3 py-2 text-sm" />
          </div>
          <div>
            <Label htmlFor="edit-retention">Retention Days</Label>
            <Input id="edit-retention" type="number" min={1} max={365} value={form.retention_days} onChange={(e) => setForm({ ...form, retention_days: Number(e.target.value) })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="edit-start">Start</Label><Input id="edit-start" type="datetime-local" value={new Date(new Date(form.start_date).getTime() - new Date(form.start_date).getTimezoneOffset() * 60000).toISOString().slice(0, 16)} onChange={(e) => { if (e.target.value) setForm({ ...form, start_date: new Date(e.target.value).toISOString() }); }} required /></div>
            <div><Label htmlFor="edit-end">End</Label><Input id="edit-end" type="datetime-local" value={new Date(new Date(form.end_date).getTime() - new Date(form.end_date).getTimezoneOffset() * 60000).toISOString().slice(0, 16)} onChange={(e) => { if (e.target.value) setForm({ ...form, end_date: new Date(e.target.value).toISOString() }); }} required /></div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" disabled={busy} onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save Changes'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

export function EventDetailContent({ eventId, canManage = false }: EventDetailContentProps) {
  const [event, setEvent] = useState<EventData | null>(null);
  const [stations, setStations] = useState<StationRow[]>([]);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 5000); return () => window.clearInterval(timer); }, []);
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  useNavigationData({ loading: state === 'loading', error, hasData: event?.id === eventId });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setState('loading');
      setError(null);
      try {
        const res = await fetch(`/api/events/${eventId}`, { signal: controller.signal, cache: 'no-store' });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || 'Failed to load event');
        if (controller.signal.aborted) return;
        setEvent(result.event);
        setStations(result.stations ?? []);
        setTemplates(result.templates ?? []);
        setAuditLogs(result.auditLogs ?? []);
        setState('loaded');
      } catch (e) {
        if (!controller.signal.aborted) { setError(e instanceof Error ? e.message : 'Failed to load event'); setState('error'); }
      }
    }
    load();
    return () => controller.abort();
  }, [eventId, refreshKey]);

  if (state === 'loading' && event?.id !== eventId) {
    return <DashboardSkeleton variant="detail" />;
  }
  if (state === 'error' || !event) {
    return (
      <Card className="flex flex-col items-center gap-4 py-12 text-center border-error/20 bg-error/5">
        <AlertCircle className="h-10 w-10 text-error" />
        <h2 className="text-xl font-bold text-foreground">Unable to load event</h2>
        <p className="text-sm text-foreground-secondary">{error}</p>
        <Button variant="secondary" onClick={() => setRefreshKey(key => key + 1)}>
          <RefreshCw className="mr-2 h-4 w-4" /> TRY AGAIN
        </Button>
      </Card>
    );
  }

  const status = formatEventStatus(event);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">EVENT</span>
            <span className="font-mono text-xs text-foreground-muted">{event.code}</span>
          </div>
          <h1 className="text-3xl font-bold text-foreground">{event.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-foreground-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              {formatDateTime(event.start_date)} — {formatDateTime(event.end_date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-4 w-4" />
              {stations.length} stations
            </span>
            <StatusBadge status={status.label} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setRefreshKey((key) => key + 1)}>Refresh</Button>
          <Link href="/dashboard/events" className="inline-flex items-center rounded-xl border border-border px-4 py-2 text-sm">
            <ChevronDown className="mr-2 h-4 w-4" /> BACK TO EVENTS
          </Link>
        </div>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="flex w-full flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
          <TabsTrigger value="stations">Stations</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          {canManage && <TabsTrigger value="settings">Settings</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <OverviewTab event={event} stations={stations} auditLogs={auditLogs} now={now} />
        </TabsContent>
        <TabsContent value="sessions" className="mt-6">
          <SessionsTab eventId={eventId} stations={stations} />
        </TabsContent>
        <TabsContent value="stations" className="mt-6">
          <StationsTab stations={stations} now={now} />
        </TabsContent>
        <TabsContent value="templates" className="mt-6">
          <TemplatesTab templates={templates} />
        </TabsContent>
        {canManage && <TabsContent value="settings" className="mt-6">
          <SettingsTab event={event} onSaved={() => setRefreshKey((key) => key + 1)} />
        </TabsContent>}
      </Tabs>
    </div>
  );
}
