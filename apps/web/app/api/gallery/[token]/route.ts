import { NextResponse } from 'next/server';
import { apiError, checkDb } from '@/lib/backend/operations';
import { requireGallery } from '@/lib/backend/gallery';

export async function GET(_req: Request, { params }: { params: { token: string } }) {
  try {
    const { supabase, link, session } = await requireGallery(params.token);
    const [photos, event] = await Promise.all([
      supabase.from('photos').select('id,slot_index,storage_path,file_name,width,height').eq('tenant_id', link.tenant_id).eq('session_id', link.session_id).eq('asset_type', 'FINAL').eq('is_confirmed', true).order('slot_index'),
      supabase.from('events').select('name').eq('tenant_id', link.tenant_id).eq('id', session.event_id).maybeSingle(),
    ]);
    checkDb(photos.error); checkDb(event.error);
    const signedPhotos = await Promise.all((photos.data ?? []).map(async photo => {
      const lifetime = Math.max(1, Math.min(300, Math.floor((Date.parse(link.expires_at) - Date.now()) / 1000)));
      const signed = await supabase.storage.from(process.env.NEXT_PUBLIC_STORAGE_FINAL_BUCKET || 'photobooth-final').createSignedUrl(photo.storage_path, lifetime);
      checkDb(signed.error);
      return { id: photo.id,slot_index: photo.slot_index,file_name: photo.file_name,width: photo.width,height: photo.height,url: signed.data?.signedUrl ?? null };
    }));
    // Recheck the capability under lock and count atomically before returning.
    const access = await supabase.rpc('public_gallery_access', { p_token: params.token,p_photo_id: null });
    checkDb(access.error);
    return NextResponse.json({ session_code: session.session_code,customer_name: session.customer_name,event_name: event.data?.name ?? null,expires_at: link.expires_at,photos: signedPhotos }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) { return apiError(error); }
}
