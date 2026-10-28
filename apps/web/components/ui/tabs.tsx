'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface TabsProps {
  children: React.ReactNode;
  defaultValue: string;
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export const Tabs = ({ children, defaultValue, value, onValueChange, className }: TabsProps) => {
  const [activeValue, setActiveValue] = React.useState(defaultValue);
  const id = React.useId();
  const controlled = value !== undefined;
  const currentValue = controlled ? value : activeValue;

  return (
    <TabsContext.Provider value={{ id, value: currentValue, onValueChange: (next) => {
      if (!controlled) setActiveValue(next);
      onValueChange?.(next);
    } }}>
      <div className={cn(className)}>{children}</div>
    </TabsContext.Provider>
  );
};

interface TabsListProps {
  children: React.ReactNode;
  className?: string;
}

export const TabsList = ({ children, className }: TabsListProps) => (
  <div
    className={cn(
      'flex min-h-10 items-center overflow-x-auto rounded-xl bg-surface-muted p-1 text-foreground-muted',
      className
    )}
    role="tablist"
    aria-orientation="horizontal"
    onKeyDown={(event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'));
      const index = tabs.indexOf(document.activeElement as HTMLButtonElement);
      if (index < 0 || tabs.length === 0) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
        (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus();
      tabs[next].click();
    }}
  >
    {children}
  </div>
);

interface TabsTriggerProps {
  value: string;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
  onValueChange?: (value: string) => void;
}

export const TabsTrigger = React.forwardRef<HTMLButtonElement, TabsTriggerProps>(
  ({ value, children, disabled, className, onValueChange, ...props }, ref) => {
    const context = React.useContext(TabsContext);
    if (!context) throw new Error('TabsTrigger must be used within Tabs');

    const isActive = context.value === value;

    return (
      <button
        type="button"
        ref={ref}
        role="tab"
        aria-selected={isActive}
        aria-controls={`${context.id}-content-${value}`}
        id={`${context.id}-trigger-${value}`}
        tabIndex={isActive ? 0 : -1}
        data-state={isActive ? 'active' : 'inactive'}
        data-disabled={disabled}
        onClick={() => !disabled && context.onValueChange(value)}
        disabled={disabled}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
          isActive
            ? 'bg-surface text-foreground shadow-sm'
            : 'hover:bg-surface hover:text-foreground',
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

TabsTrigger.displayName = 'TabsTrigger';

interface TabsContentProps {
  value: string;
  children: React.ReactNode;
  className?: string;
}

const TabsContext = React.createContext<{
  id: string;
  value: string;
  onValueChange: (value: string) => void;
} | null>(null);

export const TabsContent = ({ value, children, className }: TabsContentProps) => {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error('TabsContent must be used within Tabs');

  const isActive = context.value === value;

  return (
    <div
      role="tabpanel"
      hidden={!isActive}
      tabIndex={0}
      id={`${context.id}-content-${value}`}
      aria-labelledby={`${context.id}-trigger-${value}`}
      className={cn('mt-4 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2', className)}
    >
      {isActive ? children : null}
    </div>
  );
};

TabsContent.displayName = 'TabsContent';
