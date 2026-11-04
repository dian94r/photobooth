import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from '@photobooth/database';
import { mockPaymentRuntimeAllowed } from './mock-payment-config';

export type Role = 'PLATFORM_OWNER' | 'TENANT_ADMIN' | 'OPERATOR' | 'USER';
export type Plan = 'FREE' | 'PRO' | 'ENTERPRISE' | string;

export type EntitlementContext = {
  profileId: string;
  tenantId: string;
  role: Role;
  plan: Plan;
  accountActive: boolean;
  expiresAt: string | null;
  features: Record<string, boolean>;
  quotas: Record<string, number | null>;
  subscriptionAuthoritative: boolean;
};

export async function resolveEntitlements(supabase: SupabaseClient<Database>, user: User, tenantId?: string): Promise<EntitlementContext> {
  const profileQuery = (supabase as unknown as { from: (table: string) => any }).from('profiles')
    .select('id, tenant_id, role, account_status').eq('user_id', user.id).single();
  const { data: profile, error: profileError } = await profileQuery;
  if (profileError || !profile) throw new Error('Operational access required');
  if (tenantId && profile.tenant_id !== tenantId) throw new Error('Operational access required');

  const context: EntitlementContext = {
    profileId: profile.id,
    tenantId: profile.tenant_id,
    role: profile.role,
    plan: '',
    accountActive: profile.account_status === 'ACTIVE',
    expiresAt: null,
    features: {},
    quotas: {},
    subscriptionAuthoritative: false,
  };

  const db = supabase as unknown as { from: (table: string) => any; rpc: (fn: string, args: Record<string, unknown>) => any };
  const subscription = await db.from('subscriptions')
    .select('plan_key, status, expires_at, current_period_end, payment_source')
    .eq('tenant_id', profile.tenant_id).maybeSingle();
  const entitlement = await db.rpc('effective_permission_context', { p_tenant_id: profile.tenant_id });
  if (subscription.error || !subscription.data || entitlement.error || !entitlement.data) return context;

  const row = subscription.data;
  if (row.payment_source === 'mock_payment' && !mockPaymentRuntimeAllowed()) {
    context.accountActive = false;
    return context;
  }
  const effective = entitlement.data as {
    active?: boolean;
    subscription_id?: string | null;
    plan_key?: string | null;
    features?: Record<string, boolean>;
    max_stations?: number | null;
    max_events?: number | null;
  };
  const now = Date.now();
  const expired = [row.expires_at, row.current_period_end].some((value: string | null) => value && Date.parse(value) <= now);
  context.subscriptionAuthoritative = Boolean(effective.active && effective.subscription_id !== null && !expired);
  context.plan = row.plan_key ?? effective.plan_key ?? '';
  context.expiresAt = row.expires_at ?? row.current_period_end ?? null;
  context.accountActive = context.accountActive && context.subscriptionAuthoritative;
  if (context.subscriptionAuthoritative) {
    const features = effective.features ?? {};
    context.features = {
      operations: true,
      sessions: true,
      galleries: true,
      printing: features.printer === true,
      analytics_advanced: features.advanced_analytics === true,
      gallery_management: features.configurable_gallery_expiry === true,
      team_management: features.team === true,
      custom_domain: features.custom_domain === true,
      custom_integrations: features.custom_integrations === true,
      custom_branding: features.custom_branding === true,
    };
    context.quotas = {
      stations: typeof effective.max_stations === 'number' ? effective.max_stations : null,
      events: typeof effective.max_events === 'number' ? effective.max_events : null,
    };
  }
  return context;
}

export function isExpired(context: EntitlementContext, now = Date.now()) {
  return !!context.expiresAt && Date.parse(context.expiresAt) <= now;
}

export function canFeature(context: EntitlementContext, feature: string, write = false) {
  if (!context.accountActive || (write && (!context.subscriptionAuthoritative || isExpired(context)))) return false;
  return context.features[feature] === true;
}
