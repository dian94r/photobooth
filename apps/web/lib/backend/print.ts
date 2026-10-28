import { createPrintJobSchema, reprintSchema } from '@photobooth/validation';
import { ApiError, checkDb, mutate, requirePermission, requireResourceAssignment } from './operations';

export async function createPrintRequest(input: unknown, reprint = false) {
  const context = await requirePermission(reprint ? 'reprint.write' : 'print.write');
  const { supabase, tenantId } = context;
  const body = reprint ? reprintSchema.parse(input) : createPrintJobSchema.parse(input);
  const { data: photo, error } = await supabase.from('photos').select('*')
    .eq('tenant_id', tenantId).eq('id', body.photo_id).eq('session_id', body.session_id)
    .eq('asset_type', 'FINAL').eq('is_confirmed', true).maybeSingle();
  checkDb(error);
  if (!photo) throw new ApiError('Confirmed FINAL photo not found', 404);
  const session = await supabase.from('sessions').select('event_id,station_id').eq('tenant_id', tenantId).eq('id', body.session_id).single();
  checkDb(session.error);
  if (!session.data) throw new ApiError('Session not found', 404);
  await requireResourceAssignment(context, session.data.event_id, session.data.station_id);
  const signed = await supabase.storage.from(process.env.NEXT_PUBLIC_STORAGE_FINAL_BUCKET || 'photobooth-final')
    .createSignedUrl(photo.storage_path, 86400);
  checkDb(signed.error);
  if (!signed.data?.signedUrl) throw new ApiError('Print asset is unavailable', 409);
  const job = await mutate(reprint ? 'reprint' : 'create', 'print_jobs', null, { ...body, image_url: signed.data.signedUrl });
  return { success: true, print_job: job, dispatch_status: 'PENDING_LOCAL_AGENT', message: 'Recorded in cloud queue. Physical dispatch requires the Local Agent; no hardware acknowledgement has been received.' };
}
