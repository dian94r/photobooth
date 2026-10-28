import type { SupabaseClient, SupabaseClientOptions } from '@supabase/supabase-js';
import type { CookieMethodsServer, CookieMethodsServerDeprecated, CookieOptionsWithName } from '@supabase/ssr';
import type { Database } from '@photobooth/database';

// SSR 0.5's declaration forwards its Schema as the third client generic, but
// supabase-js 2.116 uses that position for SchemaName. Correct the declaration
// centrally, without changing cookie/auth behavior or weakening table types.
declare module '@supabase/ssr' {
  export function createServerClient<DB extends Database = Database>(
    supabaseUrl: string,
    supabaseKey: string,
    options: SupabaseClientOptions<'public'> & {
      cookieOptions?: CookieOptionsWithName;
      cookies: CookieMethodsServer | CookieMethodsServerDeprecated;
      cookieEncoding?: 'raw' | 'base64url';
    },
  ): SupabaseClient<DB>;
}
