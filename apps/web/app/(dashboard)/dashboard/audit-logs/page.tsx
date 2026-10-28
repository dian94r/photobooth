import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { requireOperations } from '@/lib/backend/operations';
import { AuditLogsContent } from '@/components/audit-logs/audit-logs-content';
import { redirect } from 'next/navigation';

export default async function AuditLogsPage() {
  const { role } = await requireOperations();
  if (role === 'OPERATOR') redirect('/dashboard');
  return <DashboardWrapper><AuditLogsContent /></DashboardWrapper>;
}
