import * as React from 'react';
import { cn } from '@/lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'success';
type ButtonSize = 'default' | 'sm' | 'lg' | 'icon';

function getButtonClasses(variant: ButtonVariant, size: ButtonSize, className?: string): string {
  const base =
    'inline-flex items-center justify-center rounded-xl text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50';

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-gradient-to-r from-primary to-secondary text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:scale-[0.98] active:scale-95',
    secondary:
      'bg-surface border border-border text-foreground hover:bg-surface-muted',
    outline:
      'border border-border bg-transparent hover:bg-accent',
    ghost: 'hover:bg-accent',
    destructive: 'bg-error text-white hover:bg-error/90',
    success: 'bg-success text-white hover:bg-success/90',
  };

  const sizeClasses: Record<ButtonSize, string> = {
    default: 'px-5 py-2.5',
    sm: 'px-3 py-1.5 text-xs',
    lg: 'px-6 py-3',
    icon: 'h-9 w-9',
  };

  const focusClasses =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';

  return cn(base, variantClasses[variant], sizeClasses[size], focusClasses, className);
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant = 'primary', size = 'default', type = 'button', ...props }, ref) => (
      <button
       type={type}
      className={getButtonClasses(variant, size, className)}
      ref={ref}
      {...props}
    />
  ),
);
Button.displayName = 'Button';

export { Button, getButtonClasses, type ButtonVariant, type ButtonSize };
