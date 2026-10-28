// supabase/functions/process-print-job/index.ts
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

    const {
      session_id,
      station_id,
      printer_id,
      photo_id,
      idempotency_key,
      copies = 1,
      image_url,
      reason,
    } = await req.json();

    if (!idempotency_key || !session_id || !station_id || !printer_id || !photo_id || !image_url) {
      return new Response(JSON.stringify({ error: 'Missing required print parameters' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Keep this legacy endpoint on the same user-context authority as the web API.
    // Never accept tenant_id or insert service-role rows from a browser request.
    const { data: newJob, error: insertError } = await userClient.rpc('operational_mutation', {
      p_operation: 'create',
      p_entity: 'print_jobs',
      p_id: null,
      p_payload: {
        session_id,
        station_id,
        printer_id,
        photo_id,
        copies,
        image_url,
        reason,
        idempotency_key,
      },
    });

    if (insertError) throw insertError;

    return new Response(JSON.stringify({ success: true, print_job: newJob }), {
      status: 202,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
