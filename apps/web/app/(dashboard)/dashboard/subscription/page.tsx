import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { SubscriptionSummary } from '@/components/dashboard/subscription-summary';

export default function SubscriptionPage() {
  return <DashboardWrapper><div className="space-y-4"><div><h1 className="text-3xl font-bold">Subscription</h1><p className="mt-1 text-sm text-foreground-secondary">Status dan entitlement tenant dibaca dari database authoritative.</p></div><SubscriptionSummary /></div></DashboardWrapper>;
}
