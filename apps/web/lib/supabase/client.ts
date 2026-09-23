import { createBrowserClient } from '@supabase/ssr';
import { Database } from '@photobooth/database';

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'anon-key-placeholder';

  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
}
