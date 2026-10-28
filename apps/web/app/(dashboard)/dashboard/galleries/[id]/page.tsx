import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { requireOperations } from '@/lib/backend/operations';
import { GalleryDetailContent } from '@/components/galleries/gallery-detail-content';

export default async function GalleryDetailPage({ params }: { params: { id: string } }) {
  await requireOperations();
  return <DashboardWrapper><GalleryDetailContent sessionId={params.id} /></DashboardWrapper>;
}
