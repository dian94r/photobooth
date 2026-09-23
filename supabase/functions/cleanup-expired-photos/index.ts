// supabase/functions/cleanup-expired-photos/index.ts
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/**
 * cleanup-expired-photos
 * Cron-style edge function — typically triggered by pg_cron or Supabase scheduler.
 * Protected by a shared secret to prevent unauthorized invocations.
 */
serve(async (req) => {
  // ✅ Auth check — validate cron secret to prevent unauthorized triggers
  const authHeader = req.headers.get('Authorization');
  const cronSecret = Deno.env.get('CRON_SECRET');

  if (!cronSecret) {
    console.error('[cleanup] CRON_SECRET env var is not set!');
    return new Response(JSON.stringify({ error: 'Server misconfiguration.' }), {
      headers: { 'Content-Type': 'application/json' },
      status: 500,
    });
  }

  if (!authHeader || authHeader !== `Bearer ${cronSecret}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized.' }), {
      headers: { 'Content-Type': 'application/json' },
      status: 401,
    });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const now = new Date().toISOString();

    // 1. Find all expired, non-revoked tokens
    const { data: expiredTokens, error: tokenErr } = await supabaseClient
      .from('public_tokens')
      .select('id, session_id, tenant_id')
      .lt('expires_at', now)
      .eq('is_revoked', false);

    if (tokenErr) throw tokenErr;

    if (!expiredTokens || expiredTokens.length === 0) {
      return new Response(JSON.stringify({ success: true, revoked_tokens: 0 }), {
        headers: { 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    const expiredSessionIds = expiredTokens.map((t) => t.session_id);

    // 2. Mark tokens revoked
    await supabaseClient
      .from('public_tokens')
      .update({ is_revoked: true })
      .in('id', expiredTokens.map((t) => t.id));

    // 3. Log audit trail
    if (expiredSessionIds.length > 0) {
      await supabaseClient.from('audit_logs').insert(
        expiredTokens.map((t) => ({
          tenant_id: t.tenant_id,
          action: 'RETENTION_CLEANUP_EXPIRED',
          entity_type: 'SESSION',
          entity_id: t.session_id,
          payload: { reason: 'Retention policy expired' }
        }))
      );
    }

    return new Response(JSON.stringify({
      success: true,
      revoked_tokens: expiredTokens.length
    }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
