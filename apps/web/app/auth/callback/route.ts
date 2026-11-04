import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { accountLandingPath, dashboardAccessError, hasDashboardAccess, hasSubscriptionBuyerAccess } from '@/lib/role-guard';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const requestedNext = requestUrl.searchParams.get('next') ?? '/dashboard';
  const next = requestedNext.startsWith('/') && !requestedNext.startsWith('//') && !/[\\\u0000-\u001f]/.test(requestedNext) ? requestedNext : '/dashboard';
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
      const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('tenant_id,role,account_status')
          .eq('user_id', user.id)
          .maybeSingle();

      if (profileError || (!hasDashboardAccess(profile) && !hasSubscriptionBuyerAccess(profile))) {
        await supabase.auth.signOut({ scope: 'local' });
        return NextResponse.redirect(`${requestUrl.origin}/login?error=${dashboardAccessError(profileError)}`);
      }
      
      return NextResponse.redirect(`${requestUrl.origin}${accountLandingPath(profile!, next)}`);
    }
  }

  // return the user to an error page with instructions
  return NextResponse.redirect(`${requestUrl.origin}/login?error=Invalid+OAuth+callback`);
}
