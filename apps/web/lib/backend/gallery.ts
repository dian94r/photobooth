import { createClient } from '@supabase/supabase-js';
import { z } from '@photobooth/validation';
import type { Database } from '@photobooth/database';
import { ApiError, checkDb } from './operations';

export async function requireGallery(tokenInput: string) {
  const token = z.string().min(8).max(128).regex(/^[A-Za-z0-9_-]+$/).parse(tokenInput);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new ApiError('Private gallery signing is not configured', 503);
  // This client is server-only. No service key or unvalidated row is returned.
  const supabase = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const result = await supabase.from('public_tokens').select('*').eq('token', token).maybeSingle();
  checkDb(result.error);
  const link = result.data;
  if (!link) throw new ApiError('Gallery not found', 404);
  if (link.is_revoked || Date.parse(link.expires_at) <= Date.now()) throw new ApiError('Gallery link expired or revoked', 410);
  const session = await supabase.from('sessions').select('id,event_id,session_code,customer_name')
    .eq('id', link.session_id).eq('tenant_id', link.tenant_id).maybeSingle();
  checkDb(session.error);
  if (!session.data) throw new ApiError('Gallery not found', 404);
  return { supabase, link, session: session.data };
}
