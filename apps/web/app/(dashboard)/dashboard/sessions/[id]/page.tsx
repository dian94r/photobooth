import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { SessionDetailContent } from '@/components/sessions/session-detail-content';

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <DashboardWrapper>
      <SessionDetailContent sessionId={id} />
    </DashboardWrapper>
  );
}