import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@photobooth/database';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/**
 * GET /api/gallery/[token]
 * Public endpoint — validates a gallery token and returns photos.
 * Uses anon key with RLS policies to gate access (no auth required from visitor).
 * Increments access_count on each valid access.
 */
export async function GET(
  _req: Request,
  { params }: { params: { token: string } }
) {
  const { token } = params;

  if (!token || token.length < 8) {
    return NextResponse.json({ error: 'Invalid token format.' }, { status: 400 });
  }

  // Use anon client — RLS policies on public_tokens and photos handle access control
  const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false },
  });

  // 1. Validate the token
  const { data: tokenData, error: tokenError } = await supabase
    .from('public_tokens')
    .select(`
      id,
      session_id,
      tenant_id,
      expires_at,
      is_revoked,
      access_count,
      sessions (
        session_code,
        customer_name,
        events ( name )
      )
    `)
    .eq('token', token)
    .single();

  if (tokenError || !tokenData) {
    return NextResponse.json({ error: 'Gallery not found or token is invalid.' }, { status: 404 });
  }

  if (tokenData.is_revoked) {
    return NextResponse.json({ error: 'This gallery link has been revoked.' }, { status: 410 });
  }

  if (new Date(tokenData.expires_at) < new Date()) {
    return NextResponse.json({ error: 'This gallery link has expired.' }, { status: 410 });
  }

  // 2. Fetch FINAL photos for this session (RLS policy allows anon access via valid token)
  const { data: photos, error: photosError } = await supabase
    .from('photos')
    .select('id, slot_index, storage_path, file_name, mime_type, width, height')
    .eq('session_id', tokenData.session_id)
    .eq('asset_type', 'FINAL')
    .eq('is_confirmed', true)
    .order('slot_index', { ascending: true });

  if (photosError) {
    console.error('[GET /api/gallery] Photos fetch error:', photosError.message);
    return NextResponse.json({ error: 'Failed to load gallery photos.' }, { status: 500 });
  }

  // 3. Generate signed URLs for each photo (time-limited, 1 hour)
  const photosWithUrls = await Promise.all(
    (photos || []).map(async (photo) => {
      const { data: signedData } = await supabase.storage
        .from(process.env.NEXT_PUBLIC_STORAGE_FINAL_BUCKET || 'photobooth-final')
        .createSignedUrl(photo.storage_path, 3600); // 1 hour expiry

      return {
        id: photo.id,
        slot_index: photo.slot_index,
        url: signedData?.signedUrl || null,
        file_name: photo.file_name,
        width: photo.width,
        height: photo.height,
      };
    })
  );

  // 4. Increment access count (best-effort, don't fail on error)
  await supabase
    .from('public_tokens')
    .update({
      access_count: tokenData.access_count + 1,
      last_accessed_at: new Date().toISOString(),
    })
    .eq('id', tokenData.id);

  const session = tokenData.sessions as any;

  return NextResponse.json({
    session_code: session?.session_code || 'UNKNOWN',
    customer_name: session?.customer_name || null,
    event_name: session?.events?.name || 'Event',
    expires_at: tokenData.expires_at,
    photos: photosWithUrls,
  });
}
