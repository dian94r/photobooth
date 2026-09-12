// supabase/functions/generate-gallery-token/index.ts
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { session_id, tenant_id, retention_days = 7 } = await req.json();

    if (!session_id || !tenant_id) {
      return new Response(JSON.stringify({ error: 'Missing session_id or tenant_id' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Generate cryptographic random token (non-sequential, 32 characters)
    const randomBytes = new Uint8Array(24);
    crypto.getRandomValues(randomBytes);
    const token = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + retention_days);

    const { data, error } = await supabaseClient
      .from('public_tokens')
      .insert({
        tenant_id,
        session_id,
        token,
        expires_at: expiresAt.toISOString(),
        is_revoked: false,
        access_count: 0
      })
      .select()
      .single();

    if (error) throw error;

    return new Response(JSON.stringify({ token: data.token, expires_at: data.expires_at }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
