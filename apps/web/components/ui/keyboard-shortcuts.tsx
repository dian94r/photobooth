'use client';

import { useEffect, useCallback, useState } from 'react';
import { Keyboard, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';

interface Shortcut {
  keys: string[];
  description: string;
  action: () => void;
  global?: boolean;
}

const STORAGE_KEY = 'photobooth_shortcuts_help_dismissed';

export function useKeyboardShortcuts(shortcuts: Shortcut[]) {
  const { toast } = useToast();
  const [showHelp, setShowHelp] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'true') setDismissed(true);
    } catch { }
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }

      if (e.key === '?' && (e.shiftKey || e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setShowHelp(true);
        return;
      }

      for (const shortcut of shortcuts) {
        const match = shortcut.keys.every((key) => {
          if (key === 'meta') return e.metaKey;
          if (key === 'ctrl') return e.ctrlKey;
          if (key === 'shift') return e.shiftKey;
          if (key === 'alt') return e.altKey;
          return e.key.toLowerCase() === key.toLowerCase();
        });

        if (match && (shortcut.global || !e.metaKey && !e.ctrlKey)) {
          e.preventDefault();
          shortcut.action();
          toast({ title: 'Shortcut', description: shortcut.description, variant: 'info', duration: 1500 });
          break;
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts, toast]);

  const dismissHelp = useCallback(() => {
    setShowHelp(false);
    setDismissed(true);
    try { localStorage.setItem(STORAGE_KEY, 'true'); } catch { }
  }, []);

  return { showHelp, setShowHelp, dismissed, dismissHelp };
}

function formatKey(key: string): string {
  const map: Record<string, string> = {
    meta: '⌘',
    ctrl: 'Ctrl',
    shift: '⇧',
    alt: '⌥',
  };
  return map[key.toLowerCase()] || key.toUpperCase();
}

export function ShortcutsHelp({ shortcuts, showHelp, onClose }: { shortcuts: Shortcut[]; showHelp: boolean; onClose: () => void }) {
  if (!showHelp) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
      <Card className="w-full max-w-md max-h-[80vh] overflow-y-auto animate-slide-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 id="shortcuts-title" className="flex items-center gap-2 font-semibold text-foreground">
            <Keyboard className="h-5 w-5" />
            Keyboard Shortcuts
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close shortcuts help">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="p-4 space-y-3">
          {shortcuts.map((shortcut, index) => (
            <div key={index} className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
              <span className="text-sm text-foreground-secondary">{shortcut.description}</span>
              <div className="flex items-center gap-1.5">
                {shortcut.keys.map((key) => (
                  <kbd key={key} className="inline-flex items-center justify-center px-2 py-1 text-xs font-mono bg-surface-muted border border-border rounded">
                    {formatKey(key)}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="px-4 pb-4 pt-2 text-center">
          <p className="text-xs text-foreground-muted">Press <kbd className="px-1.5 py-0.5 text-xs font-mono bg-surface-muted border border-border rounded">?</kbd> to reopen</p>
        </div>
      </Card>
    </div>
  );
}

export function ShortcutsTrigger({ shortcuts, onToggle }: { shortcuts: Shortcut[]; onToggle: () => void }) {
  return (
    <Button variant="ghost" size="icon" onClick={onToggle} aria-label="Show keyboard shortcuts" title="Keyboard shortcuts (press ?)">
      <Keyboard className="h-4 w-4" />
    </Button>
  );
}