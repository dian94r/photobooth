import { dashboardAccessError, getUserRole, hasDashboardAccess, hasSubscriptionBuyerAccess } from '@/lib/role-guard';
import { createClient } from '@/lib/supabase/server';
import { UserRole } from '@photobooth/shared';
import { DashboardShellClient, DashboardViewerSync } from '@/components/layout/dashboard-shell';
import { cache } from 'react';
import { redirect } from 'next/navigation';

export interface DashboardWrapperProps {
  children: React.ReactNode;
  allowSubscriptionBuyer?: boolean;
}

// Shared only within the current server render; page guards still revalidate
// authoritative membership on every destination request, not from a client cache.
const loadDashboardViewer = cache(async () => {
  const supabase = createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const userName =
    user.user_metadata?.full_name || user.email?.split('@')[0] || 'User';
  const userEmail = user.email || undefined;
  const userAvatar = user.user_metadata?.avatar_url || undefined;

  const { data: profile, error: profileError } = await supabase.from('profiles').select('tenant_id, role, account_status').eq('user_id', user.id).maybeSingle();
  if (profileError || (!hasDashboardAccess(profile) && !hasSubscriptionBuyerAccess(profile))) {
    redirect(`/login?error=${dashboardAccessError(profileError)}`);
  }
  const effectiveRole = getUserRole(profile!.role);

  const { data: tenant }: any = profile?.tenant_id
    ? await supabase.from('tenants').select('name').eq('id', profile.tenant_id).maybeSingle()
    : { data: null };

  const { data: activeEvent }: any = profile?.tenant_id
    ? await supabase.from('events').select('name').eq('tenant_id', profile.tenant_id).eq('is_active', true).lte('start_date', new Date().toISOString()).gt('end_date', new Date().toISOString()).order('start_date', { ascending: false }).limit(1).maybeSingle()
    : { data: null };

  return { profile, viewer: { userRole: effectiveRole, userName, userEmail, userAvatar,
    tenantName: tenant?.name, activeEventName: activeEvent?.name || null } };
});

export async function DashboardShell({ children }: { children: React.ReactNode }) {
  const { viewer } = await loadDashboardViewer();
  return <DashboardShellClient initialViewer={viewer}>{children}</DashboardShellClient>;
}

export async function DashboardWrapper({ children, allowSubscriptionBuyer = false }: DashboardWrapperProps) {
  const { profile, viewer } = await loadDashboardViewer();
  if (allowSubscriptionBuyer && !hasSubscriptionBuyerAccess(profile)) redirect('/dashboard');
  if (viewer.userRole === UserRole.USER && !allowSubscriptionBuyer) redirect('/dashboard/subscription');
  return <DashboardViewerSync viewer={viewer}>{children}</DashboardViewerSync>;
}

export type { UserRole };
