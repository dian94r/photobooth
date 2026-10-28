'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SYSTEM_DEFAULTS } from '@photobooth/shared';
import { Camera, Printer as PrinterIcon, ArrowRight } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import type { DashboardStation } from './types';

interface BoothStatusProps {
  stations: DashboardStation[];
}

export function BoothStatus({ stations }: BoothStatusProps) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Booth Status</CardTitle>
        <span className="text-xs text-foreground-muted">
          {stations.length} station
        </span>
      </CardHeader>

      {stations.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm text-foreground-muted">
            Belum ada station terkonfigurasi.
          </p>
          <Link
            href="/dashboard/stations"
            className="mt-3 inline-block text-sm font-medium text-primary hover:underline"
          >
            Tambah Station
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {stations.map((station) => {
            const age = station.lastSeenAt ? now - Date.parse(station.lastSeenAt) : NaN;
            const heartbeatCurrent = Number.isFinite(age) && age >= 0 && age <= SYSTEM_DEFAULTS.HEARTBEAT_TIMEOUT_MS;
            return (
            <div
              key={station.id}
              className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div
                  className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                    heartbeatCurrent ? 'bg-success' : 'bg-error'
                  }`}
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-words font-semibold text-foreground">
                      {station.name}
                    </span>
                    <StatusBadge status={heartbeatCurrent ? station.status : 'OFFLINE'} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground-secondary">
                    <span className="inline-flex items-center gap-1.5">
                      <Camera className="h-3.5 w-3.5" />
                      {station.camera ? (
                        <>
                          {station.camera.name}
                          <span className="text-foreground-muted">
                             (readiness unknown)
                          </span>
                        </>
                      ) : (
                        <span className="text-foreground-muted">Camera N/A</span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <PrinterIcon className="h-3.5 w-3.5" />
                      {station.printer ? (
                        <>
                          {station.printer.name}
                          <span className="text-foreground-muted">
                             (readiness unknown)
                          </span>
                        </>
                      ) : (
                        <span className="text-foreground-muted">Printer N/A</span>
                      )}
                    </span>
                  </div>
                  <div className="text-xs text-foreground-muted">
                    {heartbeatCurrent
                      ? 'Laporan station tersedia'
                      : 'Station belum melaporkan kondisi terbaru. Periksa koneksi di lokasi.'}
                  </div>
                </div>
              </div>

              <Link
                href={`/booth/${encodeURIComponent(station.id)}`}
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-border px-4 py-2 text-xs font-medium text-foreground transition hover:bg-surface-muted sm:self-center"
              >
                OPEN STATION
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
