import { redirect } from 'next/navigation';
import { requireOperations } from '@/lib/backend/operations';
import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { PackagesContent } from '@/components/packages/packages-content';

export default async function PackagesPage() {
  const { role } = await requireOperations();
  if (!['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(role)) redirect('/dashboard');
  return <DashboardWrapper><PackagesContent /></DashboardWrapper>;
}
