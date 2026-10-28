import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { requireOperations } from '@/lib/backend/operations';
import { AnalyticsContent } from '@/components/analytics/analytics-content';

export default async function AnalyticsPage() {
  const { role } = await requireOperations();
  return <DashboardWrapper><AnalyticsContent canViewFinancials={role !== 'OPERATOR'} /></DashboardWrapper>;
}
