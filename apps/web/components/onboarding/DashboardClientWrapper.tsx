'use client';

import { OnboardingChecklist } from '@/components/onboarding/OnboardingChecklist';
import { SubscriptionSummary } from '@/components/dashboard/subscription-summary';

export function DashboardClientWrapper({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SubscriptionSummary />
      {children}
      <OnboardingChecklist onClose={() => {}} />
    </>
  );
}
