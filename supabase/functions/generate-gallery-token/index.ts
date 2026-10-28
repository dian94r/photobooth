// supabase/functions/generate-gallery-token/index.ts
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// CORS — batasi ke origin yang diizinkan via env var
const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') ?? 'http://localhost:3000';

const corsHeaders = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // ✅ Auth check — validate user JWT via Supabase auth
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Missing authentication token.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create user-context client to validate JWT
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Invalid or expired token.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (req.method !== 'POST') return new Response(null, { status: 405, headers: corsHeaders });
    const input = await req.json();
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !['session_id','retention_days'].includes(key)) ||
        typeof input.session_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.session_id) ||
        (input.retention_days !== undefined && (!Number.isInteger(input.retention_days) || input.retention_days < 1 || input.retention_days > 365))) {
      return new Response(JSON.stringify({ error: 'Invalid gallery request' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // The same audited RPC used by web APIs derives tenant/role from auth.uid().
    // Never accept a caller tenant or use a service-role mutation connection.
    const { data, error } = await userClient.rpc('business_mutation', {
      p_entity: 'galleries', p_operation: 'issue', p_id: null, p_payload: input,
    });
    if (error) return new Response(JSON.stringify({ error: error.code === '42501' ? 'Staff access required' : 'Gallery issuance rejected' }), {
      status: error.code === '42501' ? 403 : error.code === 'P0002' ? 404 : 409,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
