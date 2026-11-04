import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveEntitlements } from '../../../apps/web/lib/backend/entitlements';

function client(source: string) {
  return {
    from(table: string) {
      return {
        select() { return this; }, eq() { return this; },
        async single() { return { data: { id: 'profile', tenant_id: 'tenant', role: 'TENANT_ADMIN', account_status: 'ACTIVE' }, error: null }; },
        async maybeSingle() { return { data: { plan_key: 'business', status: 'ACTIVE', expires_at: '2099-01-01', current_period_end: '2099-01-01', payment_source: source }, error: null }; },
      };
    },
    async rpc() { return { data: { active: true, subscription_id: 'subscription', features: { team: true, printer: true }, max_stations: null, max_events: null }, error: null }; },
  };
}
afterEach(() => vi.unstubAllEnvs());

describe('mock subscription isolation from production entitlements', () => {
  it('denies mock entitlements in production even if a database snapshot reports them active', async () => {
    vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('APP_ENV', 'staging'); vi.stubEnv('MOCK_PAYMENT_ENABLED', 'true');
    const context = await resolveEntitlements(client('mock_payment') as never, { id: 'user' } as never);
    expect(context.subscriptionAuthoritative).toBe(false);
    expect(context.accountActive).toBe(false);
    expect(context.features).toEqual({});
  });

  it('revokes mock features as soon as the backend flag is disabled', async () => {
    vi.stubEnv('NODE_ENV', 'test'); vi.stubEnv('APP_ENV', 'test'); vi.stubEnv('MOCK_PAYMENT_ENABLED', 'false');
    const context = await resolveEntitlements(client('mock_payment') as never, { id: 'user' } as never);
    expect(context.subscriptionAuthoritative).toBe(false);
  });

  it('accepts database-authorized mock features only with the runtime opt-in', async () => {
    vi.stubEnv('NODE_ENV', 'test'); vi.stubEnv('APP_ENV', 'test'); vi.stubEnv('MOCK_PAYMENT_ENABLED', 'true');
    const context = await resolveEntitlements(client('mock_payment') as never, { id: 'user' } as never);
    expect(context.subscriptionAuthoritative).toBe(true);
    expect(context.features.team_management).toBe(true);
  });

  it('does not change authorization of an existing non-mock verified subscription', async () => {
    vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('MOCK_PAYMENT_ENABLED', 'false');
    const context = await resolveEntitlements(client('verified_provider') as never, { id: 'user' } as never);
    expect(context.subscriptionAuthoritative).toBe(true);
    expect(context.features.printing).toBe(true);
  });
});
