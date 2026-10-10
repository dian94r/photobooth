import * as React from 'react';
import { cn } from '@/lib/utils';

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}

const Dialog: React.FC<DialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  children,
}) => {
  if (!open) return null;

  const handleOverlayClick = (e: React.MouseEvent) => {
    onOpenChange(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-background/60 backdrop-blur-sm"
        onClick={handleOverlayClick}
      />
      <div
        className="relative z-10 w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-border p-6">
          <h2 className="text-xl font-bold text-foreground">{title}</h2>
          {description && (
            <p className="mt-1 text-sm text-foreground-secondary">{description}</p>
          )}
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
};

export { Dialog };
