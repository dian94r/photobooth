import { NextResponse } from 'next/server';
import { startSessionSchema } from '@photobooth/validation';
import { generateSessionCode } from '@photobooth/shared';
import { apiError, checkDb, listFilters, mutate, requireOperations, requireResourceAssignment, requirePermission } from '@/lib/backend/operations';

export async function GET(req: Request) {
  try {
    const context = await requireOperations();
    const { supabase, tenantId } = context;
    const filter = listFilters.parse(Object.fromEntries(new URL(req.url).searchParams));
    let query = supabase.from('sessions').select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false }).limit(filter.limit);
    if (filter.event_id) query = query.eq('event_id', filter.event_id);
    if (filter.station_id) query = query.eq('station_id', filter.station_id);
    if (filter.status) query = query.eq('status', filter.status);
    const { data, error } = await query;
    checkDb(error);
    let sessions = data ?? [];
    if (context.role === 'OPERATOR') {
      const assignments = await (supabase as any).from('operator_assignments').select('event_id,station_id').eq('tenant_id', tenantId).eq('profile_id', context.entitlements.profileId).eq('active', true);
      checkDb(assignments.error);
      const allowed = new Set((assignments.data ?? []).map((row: { event_id: string; station_id: string }) => `${row.event_id}:${row.station_id}`));
      sessions = sessions.filter(session => allowed.has(`${session.event_id}:${session.station_id}`));
    }
    const events = await supabase.from('events').select('id,name').eq('tenant_id', tenantId).in('id', sessions.map(session => session.event_id));
    checkDb(events.error);
    const eventById = new Map((events.data ?? []).map(event => [event.id, event]));
    return NextResponse.json({ sessions: sessions.map(session => ({ ...session, events: eventById.get(session.event_id) ?? null })) });
  } catch (error) { return apiError(error); }
}

export async function POST(req: Request) {
  try {
    const context = await requirePermission('sessions.write');
    const body = startSessionSchema.parse(await req.json());
    await requireResourceAssignment(context, body.event_id, body.station_id);
    return NextResponse.json({ session: await mutate('create', 'sessions', null, { ...body, session_code: generateSessionCode() }) }, { status: 201 });
  } catch (error) { return apiError(error); }
}
