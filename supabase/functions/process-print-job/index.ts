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

    // Use service role for the actual DB operations
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const {
      tenant_id,
      session_id,
      station_id,
      printer_id,
      idempotency_key,
      copies = 1,
      image_url
    } = await req.json();

    if (!idempotency_key || !session_id || !tenant_id) {
      return new Response(JSON.stringify({ error: 'Missing required print parameters' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 1. Check idempotency: If this key has already been created, return existing job without re-printing
    const { data: existingJob } = await supabaseClient
      .from('print_jobs')
      .select('*')
      .eq('tenant_id', tenant_id)
      .eq('idempotency_key', idempotency_key)
      .single();

    if (existingJob) {
      return new Response(JSON.stringify({
        message: 'Idempotent request: print job already recorded',
        print_job: existingJob
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 2. Insert new print job
    const { data: newJob, error: insertError } = await supabaseClient
      .from('print_jobs')
      .insert({
        tenant_id,
        session_id,
        station_id,
        printer_id: printer_id || 'default_printer',
        idempotency_key,
        status: 'QUEUED',
        copies,
        image_url,
        retries: 0
      })
      .select()
      .single();

    if (insertError) throw insertError;

    // 3. Write to audit log
    await supabaseClient.from('audit_logs').insert({
      tenant_id,
      actor_id: user.id,
      actor_email: user.email,
      action: 'PRINT_JOB_QUEUED',
      entity_type: 'PRINT_JOB',
      entity_id: newJob.id,
      payload: { session_id, station_id, copies, idempotency_key }
    });

    return new Response(JSON.stringify({ success: true, print_job: newJob }), {
      status: 201,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
