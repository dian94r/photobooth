'use client';

import Link from 'next/link';
import {
  CalendarPlus,
  Play,
  RotateCcw,
  Palette,
  Building,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface QuickAction {
  label: string;
  description: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}

const actions: QuickAction[] = [
  {
    label: 'Create Event',
    description: 'Buat event photobooth baru',
    href: '/dashboard/events',
    icon: CalendarPlus,
    accent: 'text-primary bg-primary/10',
  },
  {
    label: 'Start Session',
    description: 'Mulai sesi photobooth',
    href: '/dashboard/booth',
    icon: Play,
    accent: 'text-success bg-success/10',
  },
  {
    label: 'Reprint',
    description: 'Cetak ulang foto sesi',
    href: '/dashboard/print-queue',
    icon: RotateCcw,
    accent: 'text-warning bg-warning/10',
  },
  {
    label: 'Add Template',
    description: 'Tambah template baru',
    href: '/dashboard/templates',
    icon: Palette,
    accent: 'text-secondary bg-secondary/10',
  },
  {
    label: 'Manage Station',
    description: 'Kelola station photobooth',
    href: '/dashboard/stations',
    icon: Building,
    accent: 'text-info bg-info/10',
  },
];

export function QuickActions() {
  return (
    <Card>
      <h2 className="mb-4 text-lg font-bold text-foreground">Quick Actions</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.label}
              href={action.href}
              className="group flex flex-col items-center gap-2 rounded-xl border border-border/70 bg-surface-muted/30 p-4 text-center transition hover:border-primary/40 hover:bg-surface-muted"
            >
              <div
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-xl',
                  action.accent,
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-xs font-semibold text-foreground">
                {action.label}
              </span>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}