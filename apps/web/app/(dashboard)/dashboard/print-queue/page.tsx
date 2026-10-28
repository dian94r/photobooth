import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { PrintCenterContent } from '@/components/print-queue/print-center-content';

export default async function PrintQueuePage() {
  return (
    <DashboardWrapper>
      <PrintCenterContent />
    </DashboardWrapper>
  );
}