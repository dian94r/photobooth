import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../../apps/web/app/auth/callback/route';
import { middleware } from '../../../apps/web/middleware';
import { dashboardAccessError, hasDashboardAccess } from '../../../apps/web/lib/role-guard';

const { client } = vi.hoisted(() => ({ client: {
  auth: { exchangeCodeForSession: vi.fn(), getUser: vi.fn(), signOut: vi.fn() },
  from: vi.fn(),
} }));
vi.mock('@/lib/supabase/server', () => ({ createClient: () => client }));
vi.mock('@supabase/ssr', () => ({ createServerClient: () => client }));

const { NextRequest } = createRequire(resolve(__dirname, '../../../apps/web/package.json'))('next/server');
const user = { id: '00000000-0000-4000-8000-000000000001' };
const profile = { tenant_id: '00000000-0000-4000-8000-000000000002', role: 'OPERATOR', account_status: 'ACTIVE' };

function withProfile(data: typeof profile | null, error: unknown = null) {
  const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data, error }) };
  client.from.mockReturnValue(query);
}

beforeEach(() => {
  vi.resetAllMocks();
  client.auth.getUser.mockResolvedValue({ data: { user } });
  client.auth.exchangeCodeForSession.mockResolvedValue({ data: { user }, error: null });
  client.auth.signOut.mockResolvedValue({ error: null });
  withProfile(profile);
});

describe('Google callback membership and redirect handling', () => {
  it('ends the local session when Google succeeds but tenant membership is missing', async () => {
    withProfile(null);
    const response = await GET(new Request('http://localhost:3000/auth/callback?code=test-code'));
    expect(response.headers.get('location')).toBe('http://localhost:3000/login?error=account_access_unavailable');
    expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it.each(['DISABLED', 'SUSPENDED'])('denies a %s account without granting membership', async status => {
    withProfile({ ...profile, account_status: status });
    const response = await GET(new Request('http://localhost:3000/auth/callback?code=test-code'));
    expect(response.headers.get('location')).toContain('/login?error=account_access_unavailable');
    expect(client.auth.signOut).toHaveBeenCalledOnce();
  });

  it('allows a provisioned active member to continue to the requested internal route', async () => {
    const response = await GET(new Request('http://localhost:3000/auth/callback?code=test-code&next=/dashboard/sessions'));
    expect(response.headers.get('location')).toBe('http://localhost:3000/dashboard/sessions');
    expect(client.auth.signOut).not.toHaveBeenCalled();
  });

  it.each(['https://example.invalid', '//example.invalid', '/\\example.invalid', '/\n/example.invalid'])('does not redirect to external/control path %j', async next => {
    const url = new URL('http://localhost:3000/auth/callback?code=test-code');
    url.searchParams.set('next', next);
    const response = await GET(new Request(url));
    expect(response.headers.get('location')).toBe('http://localhost:3000/dashboard');
  });

  it('fails closed when profile lookup fails', async () => {
    withProfile(null, { message: 'test lookup failure' });
    const response = await GET(new Request('http://localhost:3000/auth/callback?code=test-code'));
    expect(response.headers.get('location')).toContain('/login?error=access_check_failed');
  });

  it.each(['42703', 'PGRST204', 'PGRST205'])('reports missing database schema %s instead of blaming membership', async code => {
    withProfile(null, { code });
    const response = await GET(new Request('http://localhost:3000/auth/callback?code=test-code'));
    expect(response.headers.get('location')).toBe('http://localhost:3000/login?error=access_schema_unavailable');
    expect(client.auth.signOut).toHaveBeenCalledOnce();
  });
});

describe('login middleware', () => {
  it('does not bounce a signed-in unprovisioned user back to dashboard', async () => {
    withProfile(null);
    const response = await middleware(new NextRequest('http://localhost:3000/login?error=account_access_unavailable'));
    expect(response.headers.get('location')).toBeNull();
  });

  it('does not bounce a disabled user back to dashboard', async () => {
    withProfile({ ...profile, account_status: 'DISABLED' });
    const response = await middleware(new NextRequest('http://localhost:3000/login'));
    expect(response.headers.get('location')).toBeNull();
  });

  it('redirects an active provisioned user without carrying old auth error parameters', async () => {
    const response = await middleware(new NextRequest('http://localhost:3000/login?error=old-error'));
    expect(response.headers.get('location')).toBe('http://localhost:3000/dashboard');
  });

  it('still protects dashboard when signed out', async () => {
    client.auth.getUser.mockResolvedValue({ data: { user: null } });
    const response = await middleware(new NextRequest('http://localhost:3000/dashboard'));
    expect(response.headers.get('location')).toBe('http://localhost:3000/login');
  });

  it('does not use an absent or non-operational profile to grant dashboard access', () => {
    expect(hasDashboardAccess(null)).toBe(false);
    expect(hasDashboardAccess({ ...profile, role: 'USER' })).toBe(false);
    expect(hasDashboardAccess({ ...profile, tenant_id: null })).toBe(false);
    expect(dashboardAccessError(null)).toBe('account_access_unavailable');
  });
});
