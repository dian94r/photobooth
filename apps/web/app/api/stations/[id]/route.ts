import { NextResponse } from 'next/server';
import { updateStationSchema } from '@photobooth/validation';
import { ApiError, apiError, checkDb, mutate, requireOperations, requireResourceAssignment, stationStatus, uuid } from '@/lib/backend/operations';

type Context = { params: { id: string } };

export async function GET(_req: Request, { params }: Context) {
  try {
    const context = await requireOperations();
    const { supabase, tenantId } = context;
    const { data, error } = await supabase.from('stations').select('*').eq('tenant_id', tenantId).eq('id', uuid.parse(params.id)).maybeSingle();
    checkDb(error);
    if (!data) throw new ApiError('Station not found', 404);
    await requireResourceAssignment(context, data.event_id, data.id);
    return NextResponse.json({ station: stationStatus(data) });
  } catch (error) { return apiError(error); }
}

export async function PATCH(req: Request, { params }: Context) {
  try {
    await requireOperations();
    const body = updateStationSchema.parse(await req.json());
    return NextResponse.json({ station: await mutate('update', 'stations', uuid.parse(params.id), body) });
  } catch (error) { return apiError(error); }
}

export async function DELETE(_req: Request, { params }: Context) {
  try { return NextResponse.json(await mutate('delete', 'stations', uuid.parse(params.id), {})); }
  catch (error) { return apiError(error); }
}
