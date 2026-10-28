import { NextResponse } from 'next/server';
import { updateOperatorSchema } from '@photobooth/validation';
import { createAdminClient } from '@/lib/supabase/server';
import { ApiError, apiError, checkDb, requireTenantFeature, uuid } from '@/lib/backend/operations';

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const actor = await requireTenantFeature('team_management', { write: true });
    if (!['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(actor.role)) throw new ApiError('Administrator access required', 403);
    const profileId = uuid.parse(params.id);
    const input = updateOperatorSchema.parse(await request.json());
    const current = await actor.supabase.from('profiles').select('id,user_id,email,full_name,role,account_status').eq('tenant_id', actor.tenantId).eq('id', profileId).eq('role', 'OPERATOR').maybeSingle();
    checkDb(current.error);
    if (!current.data) throw new ApiError('Operator not found', 404);
    if (input.event_id && input.station_id) {
      const station = await actor.supabase.from('stations').select('id,event_id').eq('tenant_id', actor.tenantId).eq('id', input.station_id).maybeSingle();
      checkDb(station.error);
      if (!station.data || station.data.event_id !== input.event_id) throw new ApiError('Station is not in the selected event', 400);
    }
    const admin = createAdminClient() as any;
    const updated = await admin.from('profiles').update({
      ...(input.full_name === undefined ? {} : { full_name: input.full_name }),
      ...(input.account_status === undefined ? {} : { account_status: input.account_status }),
    }).eq('id', profileId).eq('tenant_id', actor.tenantId).eq('role', 'OPERATOR').select('id,user_id,email,full_name,role,account_status,created_at,updated_at').single();
    if (updated.error) throw updated.error;
    if (input.event_id !== undefined || input.station_id !== undefined) {
      await admin.from('operator_assignments').update({ active: false }).eq('tenant_id', actor.tenantId).eq('profile_id', profileId).eq('active', true);
      if (input.event_id && input.station_id) {
        const assignment = await admin.from('operator_assignments').upsert({ tenant_id: actor.tenantId, profile_id: profileId, event_id: input.event_id, station_id: input.station_id, active: true }, { onConflict: 'tenant_id,profile_id,event_id,station_id' });
        if (assignment.error) throw assignment.error;
      }
    }
    await admin.from('audit_logs').insert({
      tenant_id: actor.tenantId, actor_id: actor.user.id, actor_email: actor.user.email,
      action: 'OPERATOR_UPDATE', entity_type: 'PROFILE', entity_id: profileId,
      payload: { before: { account_status: current.data.account_status }, after: input },
    });
    return NextResponse.json({ member: updated.data });
  } catch (error) { return apiError(error); }
}
