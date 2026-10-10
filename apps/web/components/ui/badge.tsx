import * as React from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline';

function getBadgeClasses(variant: BadgeVariant, className?: string): string {
  const base =
    'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors';

  const variantClasses: Record<BadgeVariant, string> = {
    default: 'bg-accent text-foreground',
    primary: 'bg-primary/10 text-primary',
    secondary: 'bg-secondary/10 text-secondary',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    destructive: 'bg-error/10 text-error',
    outline: 'border border-border text-foreground-muted',
  };

  return cn(base, variantClasses[variant], className);
}

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: BadgeVariant;
}

function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <div className={getBadgeClasses(variant, className)} {...props} />
  );
}

export { Badge, type BadgeVariant };
