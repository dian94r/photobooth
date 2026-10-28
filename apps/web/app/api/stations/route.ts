import { NextResponse } from 'next/server';
import { createStationSchema } from '@photobooth/validation';
import { apiError, checkDb, mutate, requireOperations, stationStatus, uuid } from '@/lib/backend/operations';

export async function GET(req: Request) {
  try {
    const { supabase, tenantId } = await requireOperations();
    const eventId = new URL(req.url).searchParams.get('event_id');
    let query = supabase.from('stations').select('*').eq('tenant_id', tenantId).order('name');
    if (eventId) query = query.eq('event_id', uuid.parse(eventId));
    const { data, error } = await query;
    checkDb(error);
    return NextResponse.json({ stations: (data ?? []).map(stationStatus) });
  } catch (error) { return apiError(error); }
}

export async function POST(req: Request) {
  try {
    await requireOperations();
    const body = createStationSchema.parse(await req.json());
    return NextResponse.json({ station: await mutate('create', 'stations', null, body) }, { status: 201 });
  } catch (error) { return apiError(error); }
}
