import { NextResponse } from 'next/server';
import { ApiError, apiError, checkDb, requireOperations, requireResourceAssignment, uuid } from '@/lib/backend/operations';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const context = await requireOperations();
    const { supabase, tenantId } = context;
    const id = uuid.parse(params.id);
    const job = await supabase.from('print_jobs').select('*').eq('tenant_id', tenantId).eq('id', id).maybeSingle();
    checkDb(job.error);
    if (!job.data) throw new ApiError('Print job not found', 404);
    const sessionScope = await supabase.from('sessions').select('event_id,station_id').eq('tenant_id', tenantId).eq('id', job.data.session_id).maybeSingle();
    checkDb(sessionScope.error);
    if (!sessionScope.data) throw new ApiError('Print job not found', 404);
    await requireResourceAssignment(context, sessionScope.data.event_id, sessionScope.data.station_id);
    const audits = await supabase.from('audit_logs').select('*').eq('tenant_id', tenantId)
      .eq('entity_type', 'PRINT_JOB').eq('entity_id', id).order('created_at', { ascending: false }).limit(100);
    checkDb(audits.error);
    let photo = null;
    if (job.data.photo_id) {
      const result = await supabase.from('photos').select('*').eq('tenant_id', tenantId)
        .eq('session_id', job.data.session_id).eq('id', job.data.photo_id).eq('asset_type', 'FINAL').maybeSingle();
      checkDb(result.error);
      if (result.data) {
        const signed = await supabase.storage.from(process.env.NEXT_PUBLIC_STORAGE_FINAL_BUCKET || 'photobooth-final').createSignedUrl(result.data.storage_path, 3600);
        checkDb(signed.error);
        photo = { ...result.data, signed_url: signed.data?.signedUrl ?? null };
      }
    }
    return NextResponse.json({ print_job: job.data, photo, auditLogs: audits.data });
  } catch (error) { return apiError(error); }
}
