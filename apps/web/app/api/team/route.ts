import { NextResponse } from 'next/server';
import { createOperatorSchema } from '@photobooth/validation';
import { createAdminClient } from '@/lib/supabase/server';
import { ApiError, apiError, checkDb, requireTenantFeature } from '@/lib/backend/operations';

async function teamContext(write = false) {
  const context = await requireTenantFeature('team_management', { write });
  if (!['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(context.role)) throw new ApiError('Administrator access required', 403);
  return context;
}

export async function GET() {
  try {
    const { supabase, tenantId } = await teamContext();
    const result = await supabase.from('profiles')
      .select('id,user_id,email,full_name,role,account_status,created_at,updated_at')
      .eq('tenant_id', tenantId).eq('role', 'OPERATOR').order('created_at', { ascending: false });
    checkDb(result.error);
    const assignments = await supabase.from('operator_assignments')
      .select('profile_id,event_id,station_id,active,created_at').eq('tenant_id', tenantId).eq('active', true);
    checkDb(assignments.error);
    const assignmentByProfile = new Map<string, unknown[]>();
    for (const assignment of assignments.data ?? []) {
      const rows = assignmentByProfile.get(assignment.profile_id) ?? [];
      rows.push(assignment);
      assignmentByProfile.set(assignment.profile_id, rows);
    }
    return NextResponse.json({ members: (result.data ?? []).map(member => ({
      ...member,
      assignments: assignmentByProfile.get(member.id) ?? [],
    })) });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const actor = await teamContext(true);
    const input = createOperatorSchema.parse(await request.json());
    const event = await actor.supabase.from('events').select('id').eq('tenant_id', actor.tenantId).eq('id', input.event_id ?? '').maybeSingle();
    checkDb(event.error);
    if (input.event_id && !event.data) throw new ApiError('Event not found', 404);
    if (input.station_id) {
      const station = await actor.supabase.from('stations').select('id,event_id').eq('tenant_id', actor.tenantId).eq('id', input.station_id).maybeSingle();
      checkDb(station.error);
      if (!station.data || station.data.event_id !== input.event_id) throw new ApiError('Station is not in the selected event', 400);
    }

    const admin = createAdminClient() as any;
    const invited = await admin.auth.admin.inviteUserByEmail(input.email);
    if (invited.error || !invited.data.user) throw new ApiError(invited.error?.message ?? 'Unable to invite operator', 409);
    const invitedUserId = invited.data.user.id;
    const cleanupProvisioning = async () => {
      await admin.from('operator_assignments').delete().eq('tenant_id', actor.tenantId).eq('profile_id', profile.data?.id ?? '');
      await admin.from('profiles').delete().eq('tenant_id', actor.tenantId).eq('user_id', invitedUserId);
      await admin.auth.admin.deleteUser(invitedUserId);
    };
    const profile = await admin.from('profiles').insert({
      tenant_id: actor.tenantId, user_id: invitedUserId, email: input.email,
      full_name: input.full_name, role: 'OPERATOR', account_status: 'ACTIVE',
    }).select('id,user_id,email,full_name,role,account_status,created_at,updated_at').single();
    if (profile.error) {
      await admin.auth.admin.deleteUser(invitedUserId);
      throw new ApiError('Unable to create operator membership', 409);
    }
    if (input.event_id && input.station_id) {
      const assignment = await admin.from('operator_assignments').insert({
        tenant_id: actor.tenantId, profile_id: profile.data.id, event_id: input.event_id, station_id: input.station_id,
      });
       if (assignment.error) {
         await cleanupProvisioning();
         throw new ApiError('Unable to create operator assignment', 409);
       }
     }
    const audit = await admin.from('audit_logs').insert({
      tenant_id: actor.tenantId, actor_id: actor.user.id, actor_email: actor.user.email,
      action: 'OPERATOR_CREATE', entity_type: 'PROFILE', entity_id: profile.data.id,
      payload: { after: { email: input.email, role: 'OPERATOR', account_status: 'ACTIVE' } },
    });
    if (audit.error) {
      await cleanupProvisioning();
      throw new ApiError('Unable to record operator audit event', 500);
    }
    return NextResponse.json({ member: profile.data }, { status: 201 });
  } catch (error) { return apiError(error); }
}
