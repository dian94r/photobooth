'use client';

import { PlaySquare, Printer, RotateCcw, Image, Wallet } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { formatCurrency, formatNumber } from '@/lib/format';
import type { DashboardSummary } from './types';

interface TodayOverviewProps {
  today: DashboardSummary['today'];
}

interface MetricConfig {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  hint?: string;
}

export function TodayOverview({ today }: TodayOverviewProps) {
  const metrics: MetricConfig[] = [
    {
      label: 'Sessions',
      value: formatNumber(today.sessions),
      icon: PlaySquare,
      accent: 'text-primary',
    },
    {
      label: 'Revenue',
      value: formatCurrency(today.revenue),
      icon: Wallet,
      accent: 'text-success',
      hint: today.revenue === null ? 'Belum tersedia' : undefined,
    },
    {
      label: 'Prints',
      value: formatNumber(today.prints),
      icon: Printer,
      accent: 'text-secondary',
    },
    {
      label: 'Reprints',
      value: formatNumber(today.reprints),
      icon: RotateCcw,
      accent: 'text-warning',
    },
    {
      label: 'Gallery Views',
      value: formatNumber(today.galleryViews),
      icon: Image,
      accent: 'text-info',
    },
  ];

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-foreground">Ringkasan hari ini</h2>
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label} className="min-w-0 p-4 sm:p-5">
              <div className="flex items-center gap-2 text-foreground-muted">
                <Icon className={`h-4 w-4 shrink-0 ${metric.accent}`} />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  {metric.label}
                </span>
              </div>
              <div className={`mt-3 break-words text-xl sm:text-2xl tabular-nums font-extrabold ${metric.accent}`}>
                {metric.value}
              </div>
              {metric.hint && (
                <div className="mt-1 text-xs text-foreground-muted">{metric.hint}</div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
