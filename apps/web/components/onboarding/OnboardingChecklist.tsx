'use client';

import { useEffect, useState, useCallback } from 'react';
import { Check, X, ChevronRight, Sparkles, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  href?: string;
  check: () => Promise<boolean>;
  actionLabel?: string;
}

const STORAGE_KEY = 'photobooth_onboarding_v1';

interface OnboardingState {
  dismissed: boolean;
  completedSteps: string[];
  currentStepIndex: number;
}

export function useOnboarding() {
  const [state, setState] = useState<OnboardingState>({
    dismissed: false,
    completedSteps: [],
    currentStepIndex: 0,
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as OnboardingState;
        setState(parsed);
      }
    } catch {
      // ignore parse errors
    } finally {
      setIsLoaded(true);
    }
  }, []);

  const saveState = useCallback((newState: Partial<OnboardingState>) => {
    setState((prev) => {
      const next = { ...prev, ...newState };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, []);

  const dismiss = useCallback(() => {
    saveState({ dismissed: true });
  }, [saveState]);

  const completeStep = useCallback((stepId: string) => {
    setState((prev) => {
      if (prev.completedSteps.includes(stepId)) return prev;
      const next = {
        ...prev,
        completedSteps: [...prev.completedSteps, stepId],
        currentStepIndex: Math.min(prev.currentStepIndex + 1, ONBOARDING_STEPS.length - 1),
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch { }
      return next;
    });
    toast({ title: 'Step completed!', description: `Great progress on your setup.`, variant: 'success' });
  }, [toast]);

  const reset = useCallback(() => {
    try { localStorage.removeItem(STORAGE_KEY); } catch { }
    setState({ dismissed: false, completedSteps: [], currentStepIndex: 0 });
  }, []);

  return { state, isLoaded, dismiss, completeStep, reset };
}

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'create_event',
    title: 'Create your first event',
    description: 'Set up an event with date, location, and gallery retention settings.',
    href: '/dashboard/events',
    actionLabel: 'Create Event',
    check: async () => {
      try {
        const res = await fetch('/api/events', { cache: 'no-store' });
        const data = await res.json();
        return (data.events?.length ?? 0) > 0;
      } catch { return false; }
    },
  },
  {
    id: 'add_station',
    title: 'Add a booth station',
    description: 'Configure a station with camera and printer for on-site capture.',
    href: '/dashboard/stations',
    actionLabel: 'Add Station',
    check: async () => {
      try {
        const res = await fetch('/api/stations', { cache: 'no-store' });
        const data = await res.json();
        return (data.stations?.length ?? 0) > 0;
      } catch { return false; }
    },
  },
  {
    id: 'configure_camera',
    title: 'Configure camera',
    description: 'Set up camera device for your station (USB webcam, DSLR, or phone).',
    href: '/dashboard/cameras',
    actionLabel: 'Add Camera',
    check: async () => {
      try {
        const res = await fetch('/api/devices?type=CAMERA', { cache: 'no-store' });
        const data = await res.json();
        return (data.devices?.length ?? 0) > 0;
      } catch { return false; }
    },
  },
  {
    id: 'configure_printer',
    title: 'Configure printer',
    description: 'Add a dye-sublimation printer (DNP, Mitsubishi) for instant prints.',
    href: '/dashboard/printers',
    actionLabel: 'Add Printer',
    check: async () => {
      try {
        const res = await fetch('/api/devices?type=PRINTER', { cache: 'no-store' });
        const data = await res.json();
        return (data.devices?.length ?? 0) > 0;
      } catch { return false; }
    },
  },
  {
    id: 'run_test_session',
    title: 'Run a test session',
    description: 'Open the booth page, capture photos, and verify the full flow works.',
    href: '/dashboard/stations',
    actionLabel: 'Open Booth',
    check: async () => {
      try {
        const res = await fetch('/api/sessions', { cache: 'no-store' });
        const data = await res.json();
        return (data.sessions?.length ?? 0) > 0;
      } catch { return false; }
    },
  },
];

export function OnboardingChecklist({ onClose }: { onClose: () => void }) {
  const { state, isLoaded, dismiss, completeStep, reset } = useOnboarding();
  const [stepStatus, setStepStatus] = useState<Record<string, boolean>>({});
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    async function checkAll() {
      setChecking(true);
      const results: Record<string, boolean> = {};
      for (const step of ONBOARDING_STEPS) {
        results[step.id] = await step.check();
      }
      setStepStatus(results);
      setChecking(false);
    }
    checkAll();
  }, [isLoaded]);

  const allComplete = ONBOARDING_STEPS.every((s) => stepStatus[s.id]);
  const currentStep = ONBOARDING_STEPS[state.currentStepIndex];
  const progress = ONBOARDING_STEPS.filter((s) => stepStatus[s.id]).length;

  if (!isLoaded || state.dismissed) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 w-full max-w-md animate-slide-in">
      <Card className="overflow-hidden shadow-2xl border-primary/20">
        <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-primary/10 to-secondary/10 border-b border-border">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-foreground">Setup Checklist</h3>
            <p className="text-xs text-foreground-secondary">
              {progress} of {ONBOARDING_STEPS.length} steps complete
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={dismiss} aria-label="Dismiss checklist">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
          <div className="h-2 bg-surface-muted rounded-full overflow-hidden">
            <div className="h-full bg-primary transition-all duration-300" style={{ width: `${(progress / ONBOARDING_STEPS.length) * 100}%` }} />
          </div>

          {ONBOARDING_STEPS.map((step, index) => {
            const isComplete = stepStatus[step.id];
            const isCurrent = index === state.currentStepIndex && !isComplete;
            return (
              <div
                key={step.id}
                className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                  isComplete
                    ? 'border-success/30 bg-success/5'
                    : isCurrent
                    ? 'border-primary/30 bg-primary/5'
                    : 'border-border/50 bg-surface/50'
                }`}
              >
                <div className="flex-shrink-0 mt-0.5">
                  {isComplete ? (
                    <Check className="h-5 w-5 text-success" />
                  ) : isCurrent ? (
                    <AlertTriangle className="h-5 w-5 text-primary animate-pulse" />
                  ) : (
                    <div className="h-5 w-5 rounded-full border-2 border-border" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-medium text-sm ${isComplete ? 'text-foreground' : 'text-foreground'}`}>
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-xs text-foreground-secondary">{step.description}</p>
                  {step.href && !isComplete && (
                    <Button
                      size="sm"
                      variant={isCurrent ? 'primary' : 'outline'}
                      className="mt-2"
                      onClick={() => {
                        if (typeof window !== 'undefined') {
                          window.location.href = step.href!;
                        }
                      }}
                    >
                      {step.actionLabel}
                      <ChevronRight className="ml-1 h-3 w-3" />
                    </Button>
                  )}
                  {isComplete && (
                    <p className="mt-2 text-xs text-success">✓ Completed</p>
                  )}
                </div>
              </div>
            );
          })}

          {allComplete && (
            <div className="pt-4 border-t border-border">
              <Button className="w-full" variant="success" onClick={() => { dismiss(); onClose(); }}>
                All done! Continue to Dashboard
              </Button>
              <Button variant="ghost" size="sm" className="w-full mt-2" onClick={reset}>
                Restart checklist
              </Button>
            </div>
          )}
        </div>

        {checking && (
          <div className="px-4 pb-4 text-center text-xs text-foreground-muted">
            Checking setup...
          </div>
        )}
      </Card>
    </div>
  );
}