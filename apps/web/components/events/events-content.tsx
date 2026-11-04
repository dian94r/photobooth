'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, Plus, RefreshCw, Search, AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog } from '@/components/ui/dialog';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationData } from '@/components/layout/navigation-feedback';
import { formatDateTime } from '@/lib/format';
import { createEventSchema } from '@photobooth/validation';

interface EventRow {
  id: string;
  name: string;
  code: string;
  description: string | null;
  start_date: string;
  end_date: string;
  is_active: boolean;
  retention_days: number;
  created_at: string;
}

type LoadState = 'loading' | 'loaded' | 'error' | 'empty';

function eventStatus(event: EventRow): string {
  const now = Date.now();
  const start = new Date(event.start_date).getTime();
  const end = new Date(event.end_date).getTime();
  if (!event.is_active) return 'INACTIVE';
  if (now < start) return 'SCHEDULED';
  if (now > end) return 'COMPLETED';
  return 'ACTIVE';
}

export function EventsContent({ canManage = false }: { canManage?: boolean }) {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [state, setState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  useNavigationData({ loading: state === 'loading', error, hasData: events.length > 0 || state === 'empty' });

  const loadEvents = useCallback(async (signal?: AbortSignal) => {
    setState('loading');
    setError(null);
    try {
      const response = await fetch('/api/events', { signal, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Gagal memuat events.');
      }
      const rows: EventRow[] = result.events ?? [];
      if (signal?.aborted) return;
      setEvents(rows);
      setState(rows.length === 0 ? 'empty' : 'loaded');
    } catch (loadError) {
      if (signal?.aborted) return;
      setError(
        loadError instanceof Error ? loadError.message : 'Gagal memuat events.',
      );
      setState('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadEvents(controller.signal);
    return () => controller.abort();
  }, [loadEvents, retryKey]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return events;
    return events.filter(
      (event) =>
        event.name.toLowerCase().includes(query) ||
        event.code.toLowerCase().includes(query),
    );
  }, [events, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Events</h1>
          <p className="text-sm text-foreground-secondary">
            Kelola event photobooth Anda.
          </p>
        </div>
        {canManage && <Button onClick={() => setDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Create Event
        </Button>}
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
        <Input
          variant="search"
          placeholder="Cari event atau kode..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Cari event"
        />
      </div>

      {state === 'loading' && !events.length && <DashboardSkeleton variant="table" />}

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
            <Calendar className="h-6 w-6 text-foreground-muted" />
          </div>
          <div>
            <p className="font-semibold text-foreground">No events yet.</p>
            <p className="text-sm text-foreground-secondary">
              Create your first event.
            </p>
          </div>
          {canManage && <Button onClick={() => setDialogOpen(true)}>CREATE EVENT</Button>}
        </Card>
      )}

      {(state === 'loaded' || events.length > 0) && (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/40">
                <tr className="text-xs uppercase tracking-wider text-foreground-muted">
                  <th className="px-5 py-3 font-semibold">Event</th>
                  <th className="px-5 py-3 font-semibold">Code</th>
                  <th className="px-5 py-3 font-semibold">Schedule</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((event) => (
                  <tr key={event.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-4">
                      <div className="font-medium text-foreground">
                        {event.name}
                      </div>
                      {event.description && (
                        <div className="mt-0.5 line-clamp-1 text-xs text-foreground-muted">
                          {event.description}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-foreground-secondary">
                      {event.code}
                    </td>
                    <td className="px-5 py-4 text-xs text-foreground-secondary">
                      {formatDateTime(event.start_date)}
                      <br />
                      {formatDateTime(event.end_date)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={eventStatus(event)} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/dashboard/events/${event.id}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        OPEN
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <p className="py-10 text-center text-sm text-foreground-muted">
              Tidak ada event yang cocok dengan pencarian.
            </p>
          )}
        </div>
      )}

      {canManage && <CreateEventDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreated={() => setRetryKey((k) => k + 1)}
      />}
    </div>
  );
}

interface CreateEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}

function CreateEventDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateEventDialogProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [retentionDays, setRetentionDays] = useState(7);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const reset = () => {
    setName('');
    setCode('');
    setDescription('');
    setStartDate('');
    setEndDate('');
    setRetentionDays(7);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (name.trim().length < 2) {
      setFormError('Nama event minimal 2 karakter.');
      return;
    }
    if (!/^[A-Z0-9_-]+$/.test(code.trim().toUpperCase())) {
      setFormError('Kode event hanya boleh huruf besar, angka, _ dan -.');
      return;
    }
    if (!startDate || !endDate) {
      setFormError('Tanggal mulai dan selesai wajib diisi.');
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      setFormError('Tanggal selesai harus setelah tanggal mulai.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = createEventSchema.parse({ name: name.trim(), code: code.trim().toUpperCase(), description: description.trim() || undefined, start_date: new Date(startDate).toISOString(), end_date: new Date(endDate).toISOString(), retention_days: retentionDays, is_active: true });
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Gagal membuat event.');
      }
      reset();
      onOpenChange(false);
      onCreated();
    } catch (submitError) {
      setFormError(
        submitError instanceof Error
          ? submitError.message
          : 'Gagal membuat event.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Create Event"
      description="Buat event photobooth baru."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-lg border border-error/20 bg-error/10 px-3 py-2 text-sm text-error">
            {formError}
          </div>
        )}

        <div>
          <Label htmlFor="event-name">Event Name</Label>
          <Input
            id="event-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tech Innovation Gala 2026"
            required
          />
        </div>

        <div>
          <Label htmlFor="event-code">Event Code</Label>
          <Input
            id="event-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="TECHGALA26"
            className="font-mono"
            required
          />
        </div>

        <div>
          <Label htmlFor="event-description">Description</Label>
          <textarea
            id="event-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Deskripsi event (opsional)"
            rows={3}
            className="w-full rounded-xl border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-foreground-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="event-start">Start</Label>
            <Input
              id="event-start"
              type="datetime-local"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
            <span className="text-xs text-muted-foreground">Local time, stored as UTC</span>
          </div>
          <div>
            <Label htmlFor="event-end">End</Label>
            <Input
              id="event-end"
              type="datetime-local"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              required
            />
            <span className="text-xs text-muted-foreground">Local time, stored as UTC</span>
          </div>
        </div>

        <div>
          <Label htmlFor="event-retention">Gallery Retention (hari)</Label>
          <Input
            id="event-retention"
            type="number"
            min={1}
            max={365}
            value={retentionDays}
            onChange={(e) => setRetentionDays(Number(e.target.value))}
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create Event'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
