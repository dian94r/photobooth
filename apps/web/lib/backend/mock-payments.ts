import { NextResponse } from 'next/server';
import { z } from '@photobooth/validation';
import { createAdminClient, requireAuth } from '@/lib/supabase/server';
import { ApiError, apiError, checkDb, uuid } from './operations';
import { mockPaymentRuntimeAllowed } from './mock-payment-config';

const checkoutSchema = z.object({
  plan_key: z.enum(['starter', 'professional', 'business']),
  idempotency_key: uuid,
}).strict();
const simulationSchema = z.object({
  status: z.enum(['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED']),
}).strict();

export async function requireMockPaymentActor(options: { activationAdmin?: boolean } = {}) {
  // Check before authentication or parsing a body. No browser field can enable this.
  if (!mockPaymentRuntimeAllowed()) throw new ApiError('Mock payment is disabled', 404);
  const { supabase, user } = await requireAuth();
  const profile = await supabase.from('profiles').select('tenant_id,role,account_status')
    .eq('user_id', user.id).maybeSingle();
  checkDb(profile.error);
  if (!profile.data?.tenant_id || profile.data.account_status !== 'ACTIVE' ||
    !['PLATFORM_OWNER', 'TENANT_ADMIN', 'USER'].includes(profile.data.role)) {
    throw new ApiError('An active tenant buyer membership is required', 403);
  }
  if (options.activationAdmin && !['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(profile.data.role)) {
    throw new ApiError('Subscription activation requires an authorized tenant administrator', 403);
  }
  return { userId: user.id, tenantId: profile.data.tenant_id, role: profile.data.role, admin: createAdminClient() };
}

type Actor = Awaited<ReturnType<typeof requireMockPaymentActor>>;

function checkPaymentDb(error: { code?: string; message: string } | null) {
  if (error && ['PGRST202', 'PGRST204', 'PGRST205', '42P01', '42703'].includes(error.code ?? '')) {
    throw new ApiError('Mock payment schema is unavailable. Apply migration 023 and its prerequisites on the test database.', 503);
  }
  if (error?.code === '22023') throw new ApiError('The selected plan or payment scenario is not available', 400);
  checkDb(error);
}

async function overviewFor(actor: Actor) {
  const result = await actor.admin.rpc('mock_payment_overview', { p_actor_id: actor.userId });
  checkPaymentDb(result.error);
  const raw = result.data;
  const overview = raw?.config ? {
    enabled: raw.config.checkout_enabled,
    environment: raw.config.environment,
    period_days: raw.config.period_days,
    checkout_ttl_minutes: raw.config.checkout_ttl_minutes,
    activation_mode: raw.config.activation_mode,
    can_activate: ['PLATFORM_OWNER', 'TENANT_ADMIN'].includes(actor.role) && raw.can_activate === true,
    plans: (raw.plans ?? []).map((plan: Record<string, unknown>) => ({
      ...plan, amount_minor: plan.quote_amount_minor, eligible: plan.checkout_eligible,
    })),
    subscription: raw.subscription,
    transactions: raw.transactions ?? [],
  } : null;
  if (!overview || !overview.enabled || !['development', 'test', 'staging'].includes(overview.environment) ||
    !Number.isInteger(overview.period_days) || overview.period_days <= 0 ||
    !Number.isInteger(overview.checkout_ttl_minutes) || overview.checkout_ttl_minutes <= 0 ||
    overview.activation_mode !== 'replace_from_activation') {
    throw new ApiError('Mock payment configuration is disabled or incomplete. Apply migration 023 and configure manual activation on a non-production database.', 503);
  }
  return overview;
}

function response(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store, max-age=0', Vary: 'Cookie' } });
}

function failure(error: unknown) {
  const result = apiError(error);
  result.headers.set('Cache-Control', 'no-store, max-age=0');
  return result;
}

export async function listMockPayments() {
  try {
    const actor = await requireMockPaymentActor();
    return response({ test_mode: true, overview: await overviewFor(actor) });
  } catch (error) { return failure(error); }
}

export async function createMockPayment(request: Request) {
  try {
    const actor = await requireMockPaymentActor();
    const input = checkoutSchema.parse(await request.json());
    await overviewFor(actor);
    const result = await actor.admin.rpc('mock_payment_checkout', {
      p_actor_id: actor.userId, p_plan_key: input.plan_key, p_idempotency_key: input.idempotency_key,
    });
    checkPaymentDb(result.error);
    return response({ test_mode: true, transaction: result.data }, 201);
  } catch (error) { return failure(error); }
}

export async function getMockPayment(id: string) {
  try {
    const actor = await requireMockPaymentActor();
    const transactionId = uuid.parse(id);
    const overview = await overviewFor(actor);
    let query = actor.admin.from('mock_payment_transactions').select('*')
      .eq('id', transactionId).eq('tenant_id', actor.tenantId);
    if (actor.role === 'USER') query = query.eq('user_id', actor.userId);
    const result = await query.maybeSingle();
    checkPaymentDb(result.error);
    if (!result.data) throw new ApiError('Transaction not found', 404);
    return response({ test_mode: true, transaction: result.data, subscription: overview.subscription,
      can_activate: overview.can_activate, can_simulate: result.data.user_id === actor.userId });
  } catch (error) { return failure(error); }
}

export async function simulateMockPayment(request: Request, id: string) {
  try {
    const actor = await requireMockPaymentActor();
    const transactionId = uuid.parse(id);
    const input = simulationSchema.parse(await request.json());
    await overviewFor(actor);
    const result = await actor.admin.rpc('mock_payment_settle', {
      p_actor_id: actor.userId, p_transaction_id: transactionId, p_status: input.status,
    });
    checkPaymentDb(result.error);
    const overview = await overviewFor(actor);
    return response({ test_mode: true, transaction: result.data, subscription: overview.subscription,
      can_activate: overview.can_activate, can_simulate: true });
  } catch (error) { return failure(error); }
}

export async function listMockPaymentApprovals() {
  try {
    const actor = await requireMockPaymentActor({ activationAdmin: true });
    await overviewFor(actor);
    const result = await actor.admin.rpc('mock_payment_approval_queue', { p_actor_id: actor.userId });
    checkPaymentDb(result.error);
    return response({ test_mode: true, transactions: result.data });
  } catch (error) { return failure(error); }
}

export async function activateMockPayment(request: Request, id: string) {
  try {
    const actor = await requireMockPaymentActor({ activationAdmin: true });
    const transactionId = uuid.parse(id);
    z.object({}).strict().parse(await request.json());
    await overviewFor(actor);
    const result = await actor.admin.rpc('mock_payment_activate', {
      p_actor_id: actor.userId, p_transaction_id: transactionId,
    });
    checkPaymentDb(result.error);
    const overview = await overviewFor(actor);
    return response({ test_mode: true, transaction: result.data, subscription: overview.subscription,
      can_activate: true, can_simulate: result.data.user_id === actor.userId });
  } catch (error) { return failure(error); }
}
