import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputVariant = 'default' | 'search';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  variant?: InputVariant;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant = 'default', ...props }, ref) => {
    const baseClasses =
      'flex h-10 w-full rounded-xl border bg-input px-3 py-2 text-sm text-foreground placeholder:text-foreground-muted transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

    const variantClasses =
      variant === 'search'
        ? 'pl-10 pr-10 border-border'
        : 'border-border';

    return (
      <input
        type={type}
        className={cn(baseClasses, variantClasses, className)}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

export { Input };
