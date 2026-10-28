import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const requestedNext = requestUrl.searchParams.get('next') ?? '/dashboard';
  const next = requestedNext.startsWith('/') && !requestedNext.startsWith('//') && !requestedNext.includes('://') ? requestedNext : '/dashboard';
  const error_description = requestUrl.searchParams.get('error_description');

  if (error_description) {
    return NextResponse.redirect(`${requestUrl.origin}/login?error=${encodeURIComponent(error_description)}`);
  }

  if (code) {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.exchangeCodeForSession(code);
    
    if (authError) {
      return NextResponse.redirect(`${requestUrl.origin}/login?error=${encodeURIComponent(authError.message)}`);
    }

    if (user) {
      // Create profile automatically if it doesn't exist
      const adminClient = createAdminClient();
      
      const { data: existingProfile } = await adminClient
        .from('profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
        
      if (!existingProfile) return NextResponse.redirect(`${requestUrl.origin}/login?error=${encodeURIComponent('Account is not provisioned for a tenant')}`);
      
      return NextResponse.redirect(`${requestUrl.origin}${next}`);
    }
  }

  // return the user to an error page with instructions
  return NextResponse.redirect(`${requestUrl.origin}/login?error=Invalid+OAuth+callback`);
}
