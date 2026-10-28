'use client';

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ActiveEventCard } from './active-event-card';
import { TodayOverview } from './today-overview';
import { BoothStatus } from './booth-status';
import { PrintQueue } from './print-queue';
import { Alerts } from './alerts';
import { RecentSessions } from './recent-sessions';
import { QuickActions } from './quick-actions';
import type { DashboardSummary } from './types';
import { formatDateTime } from '@/lib/format';

function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-live="polite">
      <Skeleton className="h-56 w-full" />
       <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
      <Skeleton className="h-40 w-full" />
      <span className="sr-only">Memuat data dashboard...</span>
    </div>
  );
}

export function DashboardData() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const loadDashboard = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/dashboard', {
          signal: controller.signal,
          cache: 'no-store',
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || 'Unable to load dashboard data.');
        }

        setData(result as DashboardSummary);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Unable to load dashboard data.',
          );
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    void loadDashboard();
    return () => controller.abort();
  }, [retryKey]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (error || !data) {
    return (
      <Card
        className="flex flex-col items-start gap-4 border-error/20 bg-error/5"
        role="alert"
      >
        <div>
          <h2 className="font-semibold text-foreground">
            Data dashboard belum dapat dimuat
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            {error || 'Silakan coba lagi.'}
          </p>
        </div>
        <Button
          variant="secondary"
          type="button"
          onClick={() => setRetryKey((key) => key + 1)}
          className="gap-2"
        >
          <RefreshCw className="h-4 w-4" />
          Coba lagi
        </Button>
      </Card>
    );
  }

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-foreground-muted">
        <span>Data per {formatDateTime(data.generatedAt)}. Muat ulang untuk melihat laporan terbaru.</span>
        <Button variant="outline" type="button" onClick={() => setRetryKey((key) => key + 1)} className="gap-2"><RefreshCw className="h-4 w-4" />Muat ulang</Button>
      </div>
      <ActiveEventCard event={data.activeEvent} />

      <TodayOverview today={data.today} />

      <div className="grid gap-6 lg:grid-cols-2">
        <PrintQueue jobs={data.printJobs} queue={data.printQueue} />
        <Alerts alerts={data.alerts} />
      </div>

      <BoothStatus stations={data.stations} />

      <RecentSessions sessions={data.recentSessions} />

      <QuickActions />
    </div>
  );
}
