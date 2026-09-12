import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { isExpired } from '@photobooth/shared';

export async function GET(
  _req: Request,
  { params }: { params: { token: string } }
) {
  const supabase = createServerClient();

  // 1. Query token record
  const { data: tokenRecord, error: tokenError } = await supabase
    .from('public_tokens')
    .select('*')
    .eq('token', params.token)
    .single();

  if (tokenError || !tokenRecord) {
    return NextResponse.json({ error: 'Gallery token not found' }, { status: 404 });
  }

  // 2. Validate active & unexpired (Blueprint section 18)
  if (tokenRecord.is_revoked || isExpired(tokenRecord.expires_at)) {
    return NextResponse.json({
      error: 'Gallery access has expired or was revoked',
      code: 'TOKEN_EXPIRED'
    }, { status: 410 });
  }

  // 3. Increment access count
  await supabase
    .from('public_tokens')
    .update({
      access_count: tokenRecord.access_count + 1,
      last_accessed_at: new Date().toISOString()
    })
    .eq('id', tokenRecord.id);

  // 4. Retrieve session & photos
  const { data: session } = await supabase
    .from('sessions')
    .select('*')
    .eq('id', tokenRecord.session_id)
    .single();

  const { data: photos } = await supabase
    .from('photos')
    .select('*')
    .eq('session_id', tokenRecord.session_id);

  return NextResponse.json({
    valid: true,
    session,
    photos: photos || [],
    expires_at: tokenRecord.expires_at
  });
}
