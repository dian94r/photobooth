import { redirect } from 'next/navigation';
import { requireOperations } from '@/lib/backend/operations';
import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { CustomerDetail } from '@/components/customers/customer-detail';

export default async function CustomerPage({ params }: { params: { id: string } }) {
  const { role } = await requireOperations();
  if (!['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(role)) redirect('/dashboard');
  return <DashboardWrapper><CustomerDetail id={params.id} /></DashboardWrapper>;
}
