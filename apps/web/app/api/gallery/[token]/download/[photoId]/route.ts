import { apiError, ApiError, checkDb, uuid } from '@/lib/backend/operations';
import { requireGallery } from '@/lib/backend/gallery';

export async function GET(_req: Request, { params }: { params: { token: string; photoId: string } }) {
  try {
    const { supabase, link } = await requireGallery(params.token);
    const result = await supabase.from('photos').select('id,storage_path,file_name,mime_type')
      .eq('tenant_id', link.tenant_id).eq('session_id', link.session_id).eq('id', uuid.parse(params.photoId)).eq('asset_type', 'FINAL').eq('is_confirmed', true).maybeSingle();
    checkDb(result.error);
    if (!result.data) throw new ApiError('Photo not found', 404);
    const photo = result.data;
    const signed = await supabase.storage.from(process.env.NEXT_PUBLIC_STORAGE_FINAL_BUCKET || 'photobooth-final').createSignedUrl(photo.storage_path, 300);
    checkDb(signed.error);
    if (!signed.data?.signedUrl) throw new ApiError('Photo is unavailable', 502);
    const file = await fetch(signed.data.signedUrl, { cache: 'no-store' });
    if (!file.ok || !file.body) throw new ApiError('Unable to retrieve photo', 502);
    const audit = await supabase.rpc('public_gallery_access', { p_token: params.token,p_photo_id: photo.id });
    if (audit.error) { await file.body.cancel(); checkDb(audit.error); }
    return new Response(file.body, { headers: {
      'Content-Type': photo.mime_type || 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(photo.file_name.replace(/[\r\n"]/g, '_'))}`,
      'Cache-Control': 'private, no-store',
    } });
  } catch (error) { return apiError(error); }
}
