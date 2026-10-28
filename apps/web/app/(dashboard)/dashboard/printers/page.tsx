import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { PrintersContent } from '@/components/printers/printers-content';

export default async function PrintersPage() {
  return (
    <DashboardWrapper>
      <PrintersContent />
    </DashboardWrapper>
  );
}