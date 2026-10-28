import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { requireOperations } from '@/lib/backend/operations';
import { GalleriesContent } from '@/components/galleries/galleries-content';

export default async function GalleriesPage() {
  await requireOperations();
  return <DashboardWrapper><GalleriesContent /></DashboardWrapper>;
}
