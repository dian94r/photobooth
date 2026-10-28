import { redirect } from 'next/navigation';
import { requireOperations } from '@/lib/backend/operations';
import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { OrdersContent } from '@/components/orders/orders-content';

export default async function OrdersPage() {
  const { role } = await requireOperations();
  if (!['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(role)) redirect('/dashboard');
  return <DashboardWrapper><OrdersContent /></DashboardWrapper>;
}
