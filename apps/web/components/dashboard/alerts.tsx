'use client';

import Link from 'next/link';
import { AlertTriangle, AlertCircle, Info, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import type { DashboardAlert } from './types';

interface AlertsProps {
  alerts: DashboardAlert[];
}

const severityConfig = {
  critical: {
    icon: AlertCircle,
    border: 'border-error/30 bg-error/5',
    text: 'text-error',
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-warning/30 bg-warning/5',
    text: 'text-warning',
  },
  info: {
    icon: Info,
    border: 'border-info/30 bg-info/5',
    text: 'text-info',
  },
};

export function Alerts({ alerts }: AlertsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Alerts</CardTitle>
        {alerts.length > 0 && (
          <span className="rounded-full bg-error/10 px-2.5 py-0.5 text-xs font-semibold text-error">
            {alerts.length} perlu tindakan
          </span>
        )}
      </CardHeader>

      {alerts.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-success/20 bg-success/5 px-4 py-4">
          <CheckCircle2 className="h-5 w-5 text-success" />
          <p className="text-sm text-foreground-secondary">
             No recorded alerts. Camera and printer readiness has not been verified.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {alerts.slice(0, 5).map((alert) => {
            const config = severityConfig[alert.severity];
            const Icon = config.icon;
            return (
              <li
                key={alert.id}
                className={`flex items-start gap-3 rounded-xl border p-4 ${config.border}`}
              >
                <Icon className={`h-5 w-5 shrink-0 ${config.text}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    {alert.title}
                  </p>
                  <p className="mt-0.5 text-xs text-foreground-secondary">
                    {alert.message}
                  </p>
                  <Link
                    href={alert.actionHref}
                    className={`mt-2 inline-block text-xs font-semibold hover:underline ${config.text}`}
                  >
                    {alert.actionLabel}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
