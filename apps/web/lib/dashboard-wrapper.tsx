import { getUserRole } from '@/lib/role-guard';
import { createClient } from '@/lib/supabase/server';
import { UserRole } from '@photobooth/shared';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { redirect } from 'next/navigation';

export interface DashboardWrapperProps {
  children: React.ReactNode;
}

export async function DashboardWrapper({ children }: DashboardWrapperProps) {
  const supabase = createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const role = getUserRole(user.user_metadata?.role || user.app_metadata?.role);
  const userName =
    user.user_metadata?.full_name || user.email?.split('@')[0] || 'User';
  const userEmail = user.email || undefined;
  const userAvatar = user.user_metadata?.avatar_url || undefined;

  const { data: profile }: any = await supabase.from('profiles').select('tenant_id, role').eq('user_id', user.id).maybeSingle();

  const effectiveRole = profile?.role
    ? getUserRole(profile.role)
    : role;

  const { data: tenant }: any = await supabase.from('tenants').select('name').eq('id', profile?.tenant_id || '11111111-1111-1111-1111-111111111111').maybeSingle();

  const { data: activeEvent }: any = await supabase.from('events').select('name').eq('is_active', true).order('start_date', { ascending: false }).limit(1).maybeSingle();

  return (
    <DashboardLayout
      userRole={effectiveRole}
      userName={userName}
      userEmail={userEmail}
      userAvatar={userAvatar}
      tenantName={tenant?.name}
      activeEventName={activeEvent?.name || null}
    >
      {children}
    </DashboardLayout>
  );
}

export type { UserRole };
