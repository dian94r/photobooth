import { NextResponse } from 'next/server';
import { apiError, ApiError, requireOperations } from '@/lib/backend/operations';

export async function GET() {
  try {
    const context = await requireOperations();
    if (!['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(context.role)) throw new ApiError('Administrator access required', 403);
    const db = context.supabase as any;
    const subscription = await db.from('subscriptions').select('plan_key,status,payment_verified,current_period_start,current_period_end,expires_at,payment_source,updated_at').eq('tenant_id', context.tenantId).maybeSingle();
    if (subscription.error) throw subscription.error;
    const catalog = subscription.data ? await db.from('plan_catalog').select('plan_key,display_name,price_minor,currency,max_stations,max_events,feature_printer,feature_advanced_analytics,feature_team,feature_custom_domain,feature_custom_integrations,feature_custom_branding,feature_configurable_gallery_expiry').eq('plan_key', subscription.data.plan_key).maybeSingle() : { data: null, error: null };
    if (catalog.error) throw catalog.error;
    return NextResponse.json({ subscription: subscription.data, plan: catalog.data, effective: context.entitlements });
  } catch (error) { return apiError(error); }
}
