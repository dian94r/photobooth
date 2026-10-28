import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { CamerasContent } from '@/components/cameras/cameras-content';

export default async function CamerasPage() {
  return (
    <DashboardWrapper>
      <CamerasContent />
    </DashboardWrapper>
  );
}