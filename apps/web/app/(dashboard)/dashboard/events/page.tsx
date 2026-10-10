import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { EventsContent } from '@/components/events/events-content';

export default async function EventsPage() {
  return (
    <DashboardWrapper>
      <EventsContent />
    </DashboardWrapper>
  );
}
