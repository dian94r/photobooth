// supabase/functions/sync-agent/index.ts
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

    const {
      tenant_id,
      station_id,
      sessions = [],
      photos = [],
      print_jobs = []
    } = await req.json();

    if (!tenant_id || !station_id) {
      return new Response(JSON.stringify({ error: 'Missing tenant_id or station_id' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const results = {
      synced_sessions: 0,
      synced_photos: 0,
      synced_print_jobs: 0
    };

    // Upsert sessions
    for (const sess of sessions) {
      const { error } = await supabaseClient
        .from('sessions')
        .upsert({
          id: sess.id,
          tenant_id,
          event_id: sess.event_id,
          station_id,
          session_code: sess.session_code,
          status: sess.status,
          total_photos: sess.total_photos || 3,
          completed_photos: sess.completed_photos || 0
        }, { onConflict: 'id' });

      if (!error) results.synced_sessions++;
    }

    // Upsert photos
    for (const ph of photos) {
      const { error } = await supabaseClient
        .from('photos')
        .upsert({
          id: ph.id,
          tenant_id,
          session_id: ph.session_id,
          slot_index: ph.slot_index,
          asset_type: ph.asset_type,
          storage_path: ph.storage_path,
          file_name: ph.file_name,
          file_size_bytes: ph.file_size_bytes,
          mime_type: ph.mime_type,
          width: ph.width,
          height: ph.height,
          is_confirmed: ph.is_confirmed
        }, { onConflict: 'id' });

      if (!error) results.synced_photos++;
    }

    // Upsert print jobs
    for (const pj of print_jobs) {
      const { error } = await supabaseClient
        .from('print_jobs')
        .upsert({
          id: pj.id,
          tenant_id,
          session_id: pj.session_id,
          station_id,
          printer_id: pj.printer_id,
          idempotency_key: pj.idempotency_key,
          status: pj.status,
          copies: pj.copies,
          image_url: pj.image_url,
          retries: pj.retries
        }, { onConflict: 'id' });

      if (!error) results.synced_print_jobs++;
    }

    // Record sync journal entry
    await supabaseClient.from('sync_jobs').insert({
      tenant_id,
      station_id,
      job_type: 'AGENT_OFFLINE_SYNC',
      payload: results,
      status: 'COMPLETED',
      synced_at: new Date().toISOString()
    });

    return new Response(JSON.stringify({ success: true, results }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
