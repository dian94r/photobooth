import { NextResponse } from 'next/server';
import { updateEventSchema } from '@photobooth/validation';
import { ApiError, apiError, checkDb, mutate, requireOperations, stationStatus, uuid } from '@/lib/backend/operations';

type Context = { params: { id: string } };

export async function GET(_req: Request, { params }: Context) {
  try {
    const context = await requireOperations();
    const { supabase, tenantId } = context;
    const id = uuid.parse(params.id);
    const results = await Promise.all([
      supabase.from('events').select('*').eq('tenant_id', tenantId).eq('id', id).maybeSingle(),
      supabase.from('stations').select('*').eq('tenant_id', tenantId).eq('event_id', id).order('name'),
      supabase.from('sessions').select('*').eq('tenant_id', tenantId).eq('event_id', id).order('created_at', { ascending: false }).limit(100),
      supabase.from('templates').select('*').eq('tenant_id', tenantId).order('name'),
      supabase.from('audit_logs').select('*').eq('tenant_id', tenantId).eq('entity_type', 'EVENT').eq('entity_id', id).order('created_at', { ascending: false }).limit(100),
    ]);
    results.forEach(result => checkDb(result.error));
    if (!results[0].data) throw new ApiError('Event not found', 404);
    let stations = results[1].data ?? [];
    let sessions = results[2].data ?? [];
    if (context.role === 'OPERATOR') {
      const assignments = await (supabase as any).from('operator_assignments').select('station_id').eq('tenant_id', tenantId).eq('profile_id', context.entitlements.profileId).eq('event_id', id).eq('active', true);
      checkDb(assignments.error);
      const allowedStations = new Set((assignments.data ?? []).map((row: { station_id: string }) => row.station_id));
      stations = stations.filter(station => allowedStations.has(station.id));
      sessions = sessions.filter(session => allowedStations.has(session.station_id));
      if (!allowedStations.size) throw new ApiError('Event not found', 404);
    }
    return NextResponse.json({ event: results[0].data, stations: stations.map(stationStatus), sessions, templates: context.role === 'OPERATOR' ? [] : results[3].data, auditLogs: context.role === 'OPERATOR' ? [] : results[4].data });
  } catch (error) { return apiError(error); }
}

export async function PATCH(req: Request, { params }: Context) {
  try {
    await requireOperations();
    const body = updateEventSchema.parse(await req.json());
    if (!Object.keys(body).length) throw new ApiError('Provide at least one field', 400);
    return NextResponse.json({ event: await mutate('update', 'events', uuid.parse(params.id), body) });
  } catch (error) { return apiError(error); }
}

export async function DELETE(_req: Request, { params }: Context) {
  try { return NextResponse.json(await mutate('delete', 'events', uuid.parse(params.id), {})); }
  catch (error) { return apiError(error); }
}
