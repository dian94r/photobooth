import { redirect } from 'next/navigation';
import { requireOperations } from '@/lib/backend/operations';
import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { OrderDetail } from '@/components/orders/order-detail';

export default async function OrderPage({ params }: { params: { id: string } }) {
  const { role } = await requireOperations();
  if (!['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(role)) redirect('/dashboard');
  return <DashboardWrapper><OrderDetail id={params.id} /></DashboardWrapper>;
}
