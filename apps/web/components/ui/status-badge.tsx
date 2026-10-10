import * as React from 'react';
import { cn } from '@/lib/utils';

const statusConfig: Record<string, string> = {
  READY: 'bg-success/10 text-success border-success/20',
  ONLINE: 'bg-success/10 text-success border-success/20',
  CONNECTED: 'bg-success/10 text-success border-success/20',
  IN_USE: 'bg-warning/10 text-warning border-warning/20',
  BUSY: 'bg-warning/10 text-warning border-warning/20',
  PRINTING: 'bg-warning/10 text-warning border-warning/20',
  OFFLINE: 'bg-error/10 text-error border-error/20',
  DISCONNECTED: 'bg-error/10 text-error border-error/20',
  ERROR: 'bg-error/10 text-error border-error/20',
  FAILED: 'bg-error/10 text-error border-error/20',
  PAPER_OUT: 'bg-warning/10 text-warning border-warning/20',
  MAINTENANCE: 'bg-foreground-muted/10 text-foreground-muted border-border',
  CANCELLED: 'bg-foreground-muted/10 text-foreground-muted border-border',
  COMPLETED: 'bg-success/10 text-success border-success/20',
  SHOOTING: 'bg-primary/10 text-primary border-primary/20',
  PREVIEW: 'bg-primary/10 text-primary border-primary/20',
  CONFIRMED: 'bg-success/10 text-success border-success/20',
  PROCESSING: 'bg-info/10 text-info border-info/20',
  CREATED: 'bg-foreground-muted/10 text-foreground-muted border-border',
  QUEUED: 'bg-info/10 text-info border-info/20',
  RETRYING: 'bg-warning/10 text-warning border-warning/20',
  RETRY: 'bg-warning/10 text-warning border-warning/20',
};

export interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: string;
}

function StatusBadge({ status, className, ...props }: StatusBadgeProps) {
  const badgeClass = statusConfig[status?.toUpperCase()] ?? 'bg-foreground-muted/10 text-foreground-muted border-border';
  const dotColor = statusConfig[status?.toUpperCase()]
    ? statusConfig[status.toUpperCase()].split(' ')[0].replace('bg-', 'bg-').replace('/10', '')
    : 'bg-foreground-muted';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        badgeClass,
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          dotColor.includes('success')
            ? 'bg-success'
            : dotColor.includes('warning')
              ? 'bg-warning'
              : dotColor.includes('error')
                ? 'bg-error'
                : dotColor.includes('info')
                  ? 'bg-info'
                  : dotColor.includes('primary')
                    ? 'bg-primary'
                    : 'bg-foreground-muted',
        )}
      />
      {status}
    </span>
  );
}

export { StatusBadge, statusConfig };
