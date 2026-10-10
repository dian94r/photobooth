import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { DashboardData } from '@/components/dashboard/DashboardData';

export default async function DashboardPage() {
  return (
    <DashboardWrapper>
      <DashboardData />
    </DashboardWrapper>
  );
}