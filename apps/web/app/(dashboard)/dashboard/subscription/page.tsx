import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import type { Metadata } from 'next';
import { MockPaymentContent } from '@/components/subscription/mock-payment-content';

export const metadata: Metadata = { title: 'Subscription | Photobooth' };

export default function SubscriptionPage({ searchParams }: { searchParams: { plan?: string | string[]; billing?: string | string[] } }) {
  return <DashboardWrapper allowSubscriptionBuyer={true}><div className="space-y-6"><div><h1 className="text-3xl font-bold">Subscription</h1><p className="mt-1 text-sm text-foreground-secondary">Status dan entitlement tenant dibaca dari database authoritative.</p></div><MockPaymentContent initialPlan={typeof searchParams.plan === 'string' ? searchParams.plan : undefined} billing={typeof searchParams.billing === 'string' ? searchParams.billing : 'monthly'} /></div></DashboardWrapper>;
}
