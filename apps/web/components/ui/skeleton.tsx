import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn('motion-safe:animate-pulse rounded-xl bg-surface-muted', className)}
      {...props}
    />
  );
}

export { Skeleton };
