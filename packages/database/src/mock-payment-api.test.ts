import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { createMockPayment, getMockPayment, listMockPayments, simulateMockPayment } from '../../../apps/web/lib/backend/mock-payments';
import { mockPaymentRuntimeAllowed } from '../../../apps/web/lib/backend/mock-payment-config';

const mocks = vi.hoisted(() => ({ requireAuth: vi.fn(), createAdminClient: vi.fn(), rpc: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ requireAuth: mocks.requireAuth, createAdminClient: mocks.createAdminClient }));

const userId = '11111111-1111-4111-8111-111111111111';
const tenantId = '22222222-2222-4222-8222-222222222222';
const transactionId = '33333333-3333-4333-8333-333333333333';
const key = '44444444-4444-4444-8444-444444444444';
const profile = { tenant_id: tenantId, role: 'TENANT_ADMIN', account_status: 'ACTIVE' };
const overview = { config: { checkout_enabled: true, environment: 'test', period_days: 14, checkout_ttl_minutes: 20, activation_mode: 'replace_from_activation' }, plans: [], transactions: [], subscription: null };
const transaction = { id: transactionId, user_id: userId, tenant_id: tenantId, status: 'PENDING' };
const request = (body: unknown) => new Request('http://localhost/api/subscription/mock-payments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function query(data: unknown) {
  return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data, error: null }) };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('APP_ENV', 'test');
  vi.stubEnv('MOCK_PAYMENT_ENABLED', 'true');
  mocks.requireAuth.mockResolvedValue({ user: { id: userId }, supabase: { from: () => query(profile) } });
  mocks.createAdminClient.mockReturnValue({ rpc: mocks.rpc, from: mocks.from });
  mocks.rpc.mockImplementation(async name => ({ data: name === 'mock_payment_overview' ? overview : transaction, error: null }));
  mocks.from.mockReturnValue(query(transaction));
});
afterEach(() => vi.unstubAllEnvs());

describe('mock payment runtime boundary', () => {
  it('is disabled without explicit backend flags', () => {
    expect(mockPaymentRuntimeAllowed({})).toBe(false);
    expect(mockPaymentRuntimeAllowed({ NODE_ENV: 'development', APP_ENV: 'development' })).toBe(false);
    expect(mockPaymentRuntimeAllowed({ NODE_ENV: 'development', MOCK_PAYMENT_ENABLED: 'true' })).toBe(false);
  });

  it.each(['production', 'development', 'test', 'staging'])('cannot be enabled in a production build even with APP_ENV=%s', async appEnv => {
    vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('APP_ENV', appEnv);
    const responses = await Promise.all([
      listMockPayments(), getMockPayment(transactionId),
      createMockPayment(request({ plan_key: 'business', idempotency_key: key })),
      simulateMockPayment(request({ status: 'PAID' }), transactionId),
    ]);
    expect(responses.map(result => result.status)).toEqual([404, 404, 404, 404]);
    expect(mocks.requireAuth).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('denies unauthenticated access', async () => {
    mocks.requireAuth.mockRejectedValue(new Error('Unauthorized'));
    expect((await listMockPayments()).status).toBe(401);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it.each([
    { ...profile, role: 'OPERATOR' },
    { ...profile, account_status: 'DISABLED' }, { ...profile, tenant_id: null },
  ])('denies ineligible membership %j before using elevated credentials', async membership => {
    mocks.requireAuth.mockResolvedValue({ user: { id: userId }, supabase: { from: () => query(membership) } });
    expect((await createMockPayment(request({ plan_key: 'starter', idempotency_key: key }))).status).toBe(403);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it('requires the database opt-in and explicit duration policy too', async () => {
    mocks.rpc.mockResolvedValue({ data: { ...overview, config: { ...overview.config, checkout_enabled: false, period_days: null } }, error: null });
    expect((await createMockPayment(request({ plan_key: 'starter', idempotency_key: key }))).status).toBe(503);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
});

describe('mock checkout route contract', () => {
  it('normalizes the database overview into the UI contract without changing the rupiah quote', async () => {
    mocks.rpc.mockResolvedValue({ data: { ...overview, plans: [{ plan_key: 'starter', display_name: 'Starter', quote_amount_minor: 99000, checkout_eligible: true, currency: 'IDR' }] }, error: null });
    const response = await listMockPayments();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.overview.plans[0]).toMatchObject({ amount_minor: 99000, eligible: true });
    expect(body.overview.transactions).toEqual([]);
    expect(body.overview.period_days).toBe(14);
  });

  it.each([
    { plan_key: 'starter', idempotency_key: key, amount_minor: 1 },
    { plan_key: 'starter', idempotency_key: key, status: 'PAID' },
    { plan_key: 'starter', idempotency_key: key, tenant_id: tenantId },
    { plan_key: 'invalid', idempotency_key: key },
    { plan_key: 'starter', idempotency_key: 'invalid' },
  ])('rejects untrusted or malformed checkout fields %j', async body => {
    expect((await createMockPayment(request(body))).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('sends only the server identity, catalog plan key and request id to the trusted RPC', async () => {
    const response = await createMockPayment(request({ plan_key: 'starter', idempotency_key: key }));
    expect(response.status).toBe(201);
    expect(mocks.rpc).toHaveBeenCalledWith('mock_payment_checkout', { p_actor_id: userId, p_plan_key: 'starter', p_idempotency_key: key });
    expect(response.headers.get('cache-control')).toContain('no-store');
  });

  it('scopes detail reads to the current user and tenant', async () => {
    mocks.requireAuth.mockResolvedValue({ user: { id: userId }, supabase: { from: () => query({ ...profile, role: 'USER' }) } });
    const scopedQuery = query(null); mocks.from.mockReturnValue(scopedQuery);
    expect((await getMockPayment(transactionId)).status).toBe(404);
    expect(scopedQuery.eq).toHaveBeenCalledWith('tenant_id', tenantId);
    expect(scopedQuery.eq).toHaveBeenCalledWith('user_id', userId);
  });

  it('does not activate anything when a result/detail URL is opened', async () => {
    expect((await getMockPayment(transactionId)).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith('mock_payment_overview', { p_actor_id: userId });
  });

  it('settles exclusively through the authorized RPC', async () => {
    const response = await simulateMockPayment(request({ status: 'PAID' }), transactionId);
    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith('mock_payment_settle', { p_actor_id: userId, p_transaction_id: transactionId, p_status: 'PAID' });
  });

  it('rejects a forged subscription verification payload', async () => {
    expect((await simulateMockPayment(request({ status: 'PAID', payment_verified: true }), transactionId)).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('returns a sanitized conflict rather than claiming success when settlement fails', async () => {
    mocks.rpc.mockImplementation(async name => name === 'mock_payment_settle'
      ? { data: null, error: { code: '23514', message: 'internal constraint name' } }
      : { data: overview, error: null });
    const response = await simulateMockPayment(request({ status: 'PAID' }), transactionId);
    expect(response.status).toBe(409);
    expect(JSON.stringify(await response.json())).not.toContain('internal constraint name');
  });
});
