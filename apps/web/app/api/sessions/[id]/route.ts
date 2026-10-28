import { NextResponse } from 'next/server';
import { updateSessionSchema } from '@photobooth/validation';
import { ApiError, apiError, checkDb, mutate, requireOperations, requireResourceAssignment, uuid } from '@/lib/backend/operations';

type Context = { params: { id: string } };

export async function GET(_req: Request, { params }: Context) {
  try {
    const context = await requireOperations();
    const { supabase, tenantId } = context;
    const id = uuid.parse(params.id);
    const [session, photos, jobs, tokens] = await Promise.all([
      supabase.from('sessions').select('*').eq('tenant_id', tenantId).eq('id', id).maybeSingle(),
      supabase.from('photos').select('*').eq('tenant_id', tenantId).eq('session_id', id).order('slot_index'),
      supabase.from('print_jobs').select('*').eq('tenant_id', tenantId).eq('session_id', id).order('created_at', { ascending: false }),
      supabase.from('public_tokens').select('*').eq('tenant_id', tenantId).eq('session_id', id).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(1).maybeSingle(),
    ]);
    [session, photos, jobs, tokens].forEach(result => checkDb(result.error));
    if (!session.data) throw new ApiError('Session not found', 404);
    await requireResourceAssignment(context, session.data.event_id, session.data.station_id);
    const entityIds = [id, ...(jobs.data ?? []).map(job => job.id)];
    const audits = await supabase.from('audit_logs').select('*').eq('tenant_id', tenantId).in('entity_type', ['SESSION','PRINT_JOB']).in('entity_id', entityIds).order('created_at', { ascending: false }).limit(100);
    checkDb(audits.error);
    const signedPhotos = await Promise.all((photos.data ?? []).map(async photo => {
      const bucket = photo.asset_type === 'FINAL' ? process.env.NEXT_PUBLIC_STORAGE_FINAL_BUCKET || 'photobooth-final' : process.env.NEXT_PUBLIC_STORAGE_ORIGINAL_BUCKET || 'photobooth-originals';
      const signed = await supabase.storage.from(bucket).createSignedUrl(photo.storage_path, 3600);
      checkDb(signed.error);
      return { ...photo, signed_url: signed.data?.signedUrl ?? null, url: signed.data?.signedUrl ?? null };
    }));
    return NextResponse.json({ session: session.data, photos: signedPhotos, printJobs: jobs.data, token: tokens.data, auditLogs: audits.data });
  } catch (error) { return apiError(error); }
}

export async function PATCH(req: Request, { params }: Context) {
  try {
    const context = await requireOperations();
    const session = await context.supabase.from('sessions').select('event_id,station_id').eq('tenant_id', context.tenantId).eq('id', uuid.parse(params.id)).maybeSingle();
    checkDb(session.error);
    if (!session.data) throw new ApiError('Session not found', 404);
    await requireResourceAssignment(context, session.data.event_id, session.data.station_id);
    const body = updateSessionSchema.parse(await req.json());
    return NextResponse.json({ session: await mutate('update', 'sessions', uuid.parse(params.id), body) });
  } catch (error) { return apiError(error); }
}
