import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/supabase/server';

/**
 * GET /api/stations
 * Protected endpoint — requires valid Supabase session.
 * Uses RLS-aware client so each tenant only sees their own stations.
 */
export async function GET() {
  try {
    const { supabase } = await requireAuth();

    const { data, error } = await supabase
      .from('stations')
      .select('id, name, status, event_id, agent_version, last_seen_at, created_at')
      .order('name', { ascending: true });

    if (error) {
      console.error('[GET /api/stations] DB error:', error.message);
      return NextResponse.json({ error: 'Failed to fetch stations.' }, { status: 500 });
    }

    return NextResponse.json({ stations: data });
  } catch (err) {
    // requireAuth() throws when no valid session
    console.warn('[GET /api/stations] Unauthorized access attempt');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
