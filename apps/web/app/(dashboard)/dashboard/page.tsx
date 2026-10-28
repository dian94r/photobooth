import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { DashboardData } from '@/components/dashboard/DashboardData';
import { DashboardClientWrapper } from '@/components/onboarding/DashboardClientWrapper';

export default async function DashboardPage() {
  return (
    <DashboardWrapper>
      <DashboardClientWrapper>
        <DashboardData />
      </DashboardClientWrapper>
    </DashboardWrapper>
  );
}