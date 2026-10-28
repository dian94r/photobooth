'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatRelativeTime } from '@/lib/format';
import type { DashboardPrintJob } from './types';

interface PrintQueueProps {
  jobs: DashboardPrintJob[];
  queue: {
    waiting: number;
    printing: number;
    completed: number;
    failed: number;
  };
}

export function PrintQueue({ jobs, queue }: PrintQueueProps) {
  const summary = [
    { label: 'Waiting', value: queue.waiting, status: 'QUEUED' },
    { label: 'Printing', value: queue.printing, status: 'PRINTING' },
    { label: 'Completed', value: queue.completed, status: 'PRINTED' },
    { label: 'Failed', value: queue.failed, status: 'FAILED' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Print Queue</CardTitle>
        <Link
          href="/dashboard/print-queue"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          OPEN PRINT CENTER
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>

      <div className="mb-4 grid grid-cols-4 gap-2">
        {summary.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-border/70 bg-surface-muted/40 p-3 text-center"
          >
            <div className="text-lg font-bold text-foreground">{item.value}</div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-foreground-muted">
              {item.label}
            </div>
          </div>
        ))}
      </div>

      {jobs.length === 0 ? (
        <div className="py-6 text-center">
          <p className="text-sm text-foreground-muted">
            Tidak ada print job terbaru.
          </p>
          <p className="mt-2 text-xs text-foreground-muted">
            Complete a booth session to create a print job.
          </p>
          <Link
            href="/dashboard/stations"
            className="mt-3 inline-block text-sm font-medium text-primary hover:underline"
          >
            Start a Session
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {jobs.slice(0, 5).map((job) => (
            <li
              key={job.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface-muted/30 px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-foreground">
                  {job.sessionCode
                    ? `#${job.sessionCode}`
                    : `Job #${job.id.slice(0, 8)}`}
                  {job.sessionCode && job.printerName
                    ? ` · ${job.printerName}`
                    : ''}
                </div>
                <div className="text-xs text-foreground-muted">
                  {job.copies} {job.copies === 1 ? 'copy' : 'copies'} ·{' '}
                  {formatRelativeTime(job.updatedAt)}
                </div>
              </div>
              <StatusBadge status={job.status} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}