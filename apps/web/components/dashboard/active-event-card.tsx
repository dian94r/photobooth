'use client';

import { Calendar, MapPin, Camera, Printer, Image, Building2 } from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatDateTime, formatTime } from '@/lib/format';
import type { DashboardActiveEvent } from './types';

interface ActiveEventCardProps {
  event: DashboardActiveEvent | null;
}

function ReadinessRow({
  icon: Icon,
  label,
  value,
  ready,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  ready: boolean;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border/70 bg-surface-muted/50 px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-foreground-secondary">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
            {label}
          </p>
          <p className="text-sm font-medium text-foreground">{value}</p>
        </div>
      </div>
      <StatusBadge status={ready ? 'READY' : 'OFFLINE'} />
    </div>
  );
}

export function ActiveEventCard({ event }: ActiveEventCardProps) {
  if (!event) {
    return (
      <Card className="flex flex-col items-center justify-center gap-4 py-12 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted">
          <Calendar className="h-6 w-6 text-foreground-muted" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">NO ACTIVE EVENT</h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            Buat event baru untuk mulai menjalankan photobooth.
          </p>
        </div>
        <Link
          href="/dashboard/events"
          className="mt-2 inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-primary to-secondary px-6 py-3 text-sm font-medium text-white shadow-lg shadow-primary/25 transition hover:scale-[0.98]"
        >
          CREATE EVENT
        </Link>
      </Card>
    );
  }

  const boothReady = event.readyStationCount > 0;
  const hasStations = event.stationCount > 0;

  return (
    <Card className="overflow-hidden p-0">
      <div className="border-b border-border bg-gradient-to-r from-primary/10 via-secondary/5 to-transparent p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success">
                ACTIVE EVENT
              </span>
              <span className="font-mono text-xs text-foreground-muted">
                {event.code}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-foreground">{event.name}</h2>
            {event.description && (
              <p className="max-w-2xl text-sm text-foreground-secondary">
                {event.description}
              </p>
            )}
          </div>
          <Link
            href={`/dashboard/events/${event.id}`}
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-primary to-secondary px-6 py-3 text-sm font-medium text-white shadow-lg shadow-primary/25 transition hover:scale-[0.98]"
          >
            OPEN EVENT
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-foreground-secondary">
          <span className="inline-flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            {formatDateTime(event.startDate)} — {formatTime(event.endDate)}
          </span>
          <span className="inline-flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            {event.stationCount} station terdaftar
          </span>
        </div>
      </div>

      <div className="grid gap-3 p-6 sm:grid-cols-2 lg:grid-cols-3">
        <ReadinessRow
          icon={Building2}
          label="Booth"
          value={`${event.readyStationCount}/${event.stationCount} siap`}
          ready={boothReady}
        />
        <ReadinessRow
          icon={Camera}
          label="Camera"
          value={boothReady ? 'Terhubung' : 'Belum siap'}
          ready={boothReady}
        />
        <ReadinessRow
          icon={Printer}
          label="Printer"
          value={boothReady ? 'Siap' : 'Belum siap'}
          ready={boothReady}
        />
        <ReadinessRow
          icon={Image}
          label="Gallery"
          value={hasStations ? 'Tersedia' : 'Belum ada station'}
          ready={hasStations}
        />
      </div>
    </Card>
  );
}