import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, hint, error, ...props }, ref) => (
    <div className="w-full">
      {label && (
        <label className="block text-xs font-semibold text-foreground-secondary uppercase tracking-wider mb-1.5">
          {label}
        </label>
      )}
      <select
        className={cn(
          'flex h-10 w-full rounded-xl border bg-input px-3 py-2 text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
          error ? 'border-error' : 'border-border',
          className,
        )}
        ref={ref}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-error">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-foreground-muted">{hint}</p>}
    </div>
  ),
);
Select.displayName = 'Select';

export { Select };
