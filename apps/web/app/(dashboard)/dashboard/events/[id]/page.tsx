import { DashboardWrapper } from '@/lib/dashboard-wrapper';
import { EventDetailContent } from '@/components/events/event-detail-content';
import { createClient } from '@/lib/supabase/server';

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile }: { data: { role: string } | null } = user ? await supabase.from('profiles').select('role').eq('user_id', user.id).maybeSingle() : { data: null };
  const canManage = !!profile && ['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(profile.role);

  return (
    <DashboardWrapper>
      <EventDetailContent eventId={id} canManage={canManage} />
    </DashboardWrapper>
  );
}
