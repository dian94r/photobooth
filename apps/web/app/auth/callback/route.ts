import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const next = requestUrl.searchParams.get('next') ?? '/dashboard';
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
        
      if (!existingProfile) {
        // Find default tenant or Luminary Studio
        const { data: defaultTenant } = await adminClient
          .from('tenants')
          .select('id')
          .eq('name', 'Luminary Studio Experience') // Our seeded tenant
          .single();
          
        if (defaultTenant) {
          const email = user.email || '';
          const fullName = user.user_metadata?.full_name || email.split('@')[0] || 'User';
          
          await adminClient.from('profiles').insert({
            tenant_id: defaultTenant.id,
            user_id: user.id,
            email: email,
            full_name: fullName,
            role: 'USER' // Default to USER role for self-registration
          });
        }
      }
      
      return NextResponse.redirect(`${requestUrl.origin}${next}`);
    }
  }

  // return the user to an error page with instructions
  return NextResponse.redirect(`${requestUrl.origin}/login?error=Invalid+OAuth+callback`);
}
