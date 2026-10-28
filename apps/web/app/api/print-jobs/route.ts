import { NextResponse } from 'next/server';
import { apiError, checkDb, listFilters, requireOperations, requirePermission } from '@/lib/backend/operations';
import { createPrintRequest } from '@/lib/backend/print';

export async function GET(req: Request) {
  try {
    const context = await requireOperations();
    const { supabase, tenantId } = context;
    const filter = listFilters.parse(Object.fromEntries(new URL(req.url).searchParams));
    let query = supabase.from('print_jobs').select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false }).limit(filter.limit);
    if (filter.session_id) query = query.eq('session_id', filter.session_id);
    if (filter.station_id) query = query.eq('station_id', filter.station_id);
    if (filter.status) query = query.eq('status', filter.status);
    const { data, error } = await query;
    checkDb(error);
    let jobs = data ?? [];
    if (context.role === 'OPERATOR') {
      const assignments = await (supabase as any).from('operator_assignments').select('event_id,station_id').eq('tenant_id', tenantId).eq('profile_id', context.entitlements.profileId).eq('active', true);
      checkDb(assignments.error);
      const allowed = new Set((assignments.data ?? []).map((row: { event_id: string; station_id: string }) => `${row.event_id}:${row.station_id}`));
      const sessionsForJobs = await supabase.from('sessions').select('id,event_id,station_id').eq('tenant_id', tenantId).in('id', jobs.map(job => job.session_id));
      checkDb(sessionsForJobs.error);
      const allowedSessions = new Set((sessionsForJobs.data ?? []).filter(session => allowed.has(`${session.event_id}:${session.station_id}`)).map(session => session.id));
      jobs = jobs.filter(job => allowedSessions.has(job.session_id));
    }
    const [sessions, stations, printers] = await Promise.all([
      supabase.from('sessions').select('id,session_code').eq('tenant_id', tenantId).in('id', jobs.map(job => job.session_id)),
      supabase.from('stations').select('id,name').eq('tenant_id', tenantId).in('id', jobs.map(job => job.station_id)),
      supabase.from('devices').select('id,name').eq('tenant_id', tenantId).in('id', jobs.map(job => job.printer_id)),
    ]);
    [sessions, stations, printers].forEach(result => checkDb(result.error));
    const sessionById = new Map((sessions.data ?? []).map(session => [session.id, session]));
    const stationById = new Map((stations.data ?? []).map(station => [station.id, station]));
    const printerById = new Map((printers.data ?? []).map(printer => [printer.id, printer]));
    return NextResponse.json({ print_jobs: jobs.map(job => ({ ...job, sessions: sessionById.get(job.session_id) ?? null, stations: stationById.get(job.station_id) ?? null, devices: printerById.get(job.printer_id) ?? null })) });
  } catch (error) { return apiError(error); }
}

export async function POST(req: Request) {
  try {
    await requirePermission('print.write');
    return NextResponse.json(await createPrintRequest(await req.json()), { status: 202 });
  } catch (error) { return apiError(error); }
}
