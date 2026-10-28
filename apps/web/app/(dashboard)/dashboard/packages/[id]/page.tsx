import { redirect } from 'next/navigation';
import { requireOperations } from '@/lib/backend/operations';
import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { PackageDetail } from '@/components/packages/package-detail';

export default async function PackagePage({ params }: { params: { id: string } }) {
  const { role } = await requireOperations();
  if (!['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(role)) redirect('/dashboard');
  return <DashboardWrapper><PackageDetail id={params.id} /></DashboardWrapper>;
}
