import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { SessionsContent } from '@/components/sessions/sessions-content';

export default async function SessionsPage() {
  return (
    <DashboardWrapper>
      <SessionsContent />
    </DashboardWrapper>
  );
}
