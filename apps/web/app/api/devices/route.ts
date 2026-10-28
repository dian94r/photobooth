import { NextResponse } from 'next/server';
import { z } from '@photobooth/validation';
import { apiError, checkDb, requireOperations, stationStatus } from '@/lib/backend/operations';

export async function GET(req: Request) {
  try {
    const { supabase, tenantId } = await requireOperations();
    const type = z.enum(['CAMERA','PRINTER']).optional().parse(new URL(req.url).searchParams.get('type') ?? undefined);
    let query = supabase.from('devices').select('*').eq('tenant_id', tenantId).order('name');
    if (type) query = query.eq('device_type', type);
    const [devices, stations] = await Promise.all([
      query,
      supabase.from('stations').select('id,camera_id,printer_id,status,last_seen_at').eq('tenant_id', tenantId),
    ]);
    checkDb(devices.error); checkDb(stations.error);
    return NextResponse.json({ devices: (devices.data ?? []).map(device => {
      const linked = (stations.data ?? []).filter(station => (device.device_type === 'CAMERA' ? station.camera_id : station.printer_id) === device.id);
      const latest = linked.map(station => station.last_seen_at).filter((value): value is string => !!value).sort().at(-1) ?? null;
      const fresh = linked.some(station => stationStatus(station).status !== 'OFFLINE');
      // Station heartbeats cannot prove that assigned hardware is ready.
      return { ...device, reported_status: device.status, status: latest && !fresh ? 'OFFLINE' : 'UNKNOWN', last_seen_at: latest, status_source: 'STATION_HEARTBEAT_ONLY', station_ids: linked.map(station => station.id) };
    }) });
  } catch (error) { return apiError(error); }
}
