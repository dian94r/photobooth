import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') ?? 'http://localhost:3000';
const corsHeaders = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  // The former implementation accepted caller-supplied tenant/resource IDs
  // and wrote with service_role. Keep this endpoint disabled until a bounded,
  // tenant-bound agent lease and acknowledgement protocol are deployed.
  return new Response(JSON.stringify({
    error: 'Agent sync is not configured',
    code: 'AGENT_SYNC_NOT_CONFIGURED',
  }), {
    status: 503,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
