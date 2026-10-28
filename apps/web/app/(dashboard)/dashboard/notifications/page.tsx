import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { requireOperations } from '@/lib/backend/operations';
import { NotificationsContent } from '@/components/notifications/notifications-content';

export default async function NotificationsPage() {
  await requireOperations();
  return <DashboardWrapper><NotificationsContent /></DashboardWrapper>;
}
