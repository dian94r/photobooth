import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const db = new PGlite();
const tenant = '11111111-1111-4111-8111-111111111111';
const otherTenant = '22222222-2222-4222-8222-222222222222';
const actor = '33333333-3333-4333-8333-333333333333';
const otherActor = '44444444-4444-4444-8444-444444444444';
const teammate = '55555555-5555-4555-8555-555555555555';
let key = 0;
type Tx = { id: string; status: string; amount_minor: number; plan_name: string; period_days: number; subscription_id: string | null; expires_at: string; paid_at: string | null };
const nextKey = () => `aaaaaaaa-aaaa-4aaa-8aaa-${String(++key).padStart(12, '0')}`;
async function value<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<{ result: T }>(sql, params)).rows[0].result;
}
const checkout = (plan = 'professional', id = actor, token = nextKey()) => value<Tx>('SELECT mock_payment_checkout($1,$2,$3) result', [id, plan, token]);
const settle = (tx: Tx, status = 'PAID', id = actor) => value<Tx>('SELECT mock_payment_settle($1,$2,$3) result', [id, tx.id, status]);
async function root(sql: string) { await db.exec(`RESET ROLE; ${sql}; SET ROLE service_role`); }
async function asUser(id = actor) { await db.exec(`RESET ROLE; SET request.jwt.claim.sub='${id}'; SET ROLE authenticated`); }
const subscription = () => value('SELECT to_jsonb(s) result FROM subscriptions s WHERE tenant_id=$1', [tenant]);

beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION trigger_set_timestamp() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END $$;
    GRANT USAGE ON SCHEMA public,auth,storage TO authenticated,anon,service_role;
    GRANT SELECT,INSERT,DELETE ON storage.objects TO authenticated;`);
  const path = resolve(__dirname, '../../../supabase/migrations');
  const files = (await readdir(path)).filter(name => /^0(0[2-9]|1[0-9]|2[0-2])_.*\.sql$/.test(name)).sort();
  expect(files).toHaveLength(21);
  for (const file of files) {
    await db.exec(await readFile(resolve(path, file), 'utf8'));
    if (file.startsWith('017_')) await db.exec('GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO authenticated,service_role');
  }
});
beforeEach(async () => {
  await root(`TRUNCATE tenants CASCADE;
    INSERT INTO tenants(id,name,slug) VALUES('${tenant}','Tenant','tenant'),('${otherTenant}','Other','other');
    INSERT INTO profiles(tenant_id,user_id,email,full_name,role) VALUES
      ('${tenant}','${actor}','admin@example.com','Admin','TENANT_ADMIN'),
      ('${otherTenant}','${otherActor}','other@example.com','Other','PLATFORM_OWNER'),
      ('${tenant}','${teammate}','team@example.com','Team','TENANT_ADMIN');
    UPDATE mock_payment_settings SET enabled=true,environment='test',period_days=30,checkout_ttl_minutes=15,activation_mode='replace_from_payment',business_amount_minor=NULL;
    UPDATE plan_catalog SET price_minor=299000,display_name='Professional',is_active=true WHERE plan_key='professional'`);
});
afterAll(() => db.close());

describe('mock SaaS payments (single-connection PGlite serialization regressions)', () => {
  it('ships fail-closed defaults and restricted settings/RPC privileges', async () => {
    await root('DELETE FROM mock_payment_settings; INSERT INTO mock_payment_settings DEFAULT VALUES');
    expect(await value('SELECT to_jsonb(c) result FROM mock_payment_settings c')).toEqual({
      singleton: true, enabled: false, environment: 'production', period_days: null,
      checkout_ttl_minutes: null, activation_mode: null, business_amount_minor: null,
    });
    expect(await value('SELECT mock_payments_enabled() result')).toBe(false);
    await asUser();
    for (const query of ['UPDATE mock_payment_settings SET enabled=true', 'SELECT * FROM mock_payment_settings',
      `SELECT mock_payment_checkout('${actor}','starter',gen_random_uuid())`,
      `SELECT mock_payment_settle('${actor}',gen_random_uuid(),'PAID')`, `SELECT mock_payment_overview('${actor}')`,
      `SELECT mock_payment_admin_tenant('${actor}')`, `INSERT INTO mock_payment_transactions DEFAULT VALUES`]) {
      await expect(db.exec(query)).rejects.toThrow('permission denied');
    }
    await db.exec('RESET ROLE; SET ROLE anon');
    await expect(checkout()).rejects.toThrow('permission denied');
    await expect(db.exec('SELECT * FROM mock_payment_transactions')).rejects.toThrow('permission denied');
  });

  it('snapshots authoritative quotes, activates without prior subscription, and never extends duplicate success', async () => {
    const tx = await checkout();
    expect(tx).toMatchObject({ status: 'PENDING', amount_minor: 299000, period_days: 30, plan_name: 'Professional', subscription_id: null });
    expect((await db.query('SELECT * FROM subscriptions')).rows).toHaveLength(0);
    await root("UPDATE plan_catalog SET price_minor=999999,display_name='Changed' WHERE plan_key='professional'; UPDATE mock_payment_settings SET period_days=7");
    const paid = await settle(tx);
    const sub = await subscription();
    expect(paid).toMatchObject({ status: 'PAID', amount_minor: 299000, plan_name: 'Professional', period_days: 30 });
    expect(sub).toMatchObject({ plan_key: 'professional', status: 'ACTIVE', payment_source: 'mock_payment', payment_verified: false, provider_reference: `mock:${tx.id}` });
    expect(Date.parse(sub.current_period_end as string) - Date.parse(sub.current_period_start as string)).toBe(30 * 86400000);
    expect(await settle(tx)).toEqual(paid);
    expect(await subscription()).toEqual(sub);
    expect(await value<number>("SELECT count(*)::int result FROM audit_logs WHERE action='mock_payment.activation'")).toBe(1);
    await asUser();
    expect(await value('SELECT effective_entitlement_context() result')).toMatchObject({ active: true, plan_key: 'professional', features: { printer: true } });
  });

  it.each(['FAILED', 'CANCELLED'])('%s and pending never alter an existing expired subscription', async status => {
    await root(`INSERT INTO subscriptions(tenant_id,plan_key,status,expires_at) VALUES('${tenant}','starter','EXPIRED','2000-01-01')`);
    const before = await subscription();
    const tx = await checkout();
    expect(await subscription()).toEqual(before);
    const terminal = await settle(tx, status);
    expect(await settle(tx, status)).toEqual(terminal);
    await expect(settle(tx)).rejects.toThrow('Terminal transaction conflict');
    expect(await subscription()).toEqual(before);
    await asUser();
    expect((await db.query('SELECT * FROM subscriptions')).rows).toHaveLength(1);
    expect(await value('SELECT effective_entitlement_context() result')).toMatchObject({ active: false });
  });

  it('renews expired subscriptions in place with replacement rather than carry-forward', async () => {
    await root(`INSERT INTO subscriptions(tenant_id,plan_key,status,current_period_end) VALUES('${tenant}','starter','EXPIRED','2000-01-01')`);
    const before = await subscription();
    const paid = await settle(await checkout());
    expect(paid.subscription_id).toBe(before.id);
    expect((await db.query('SELECT * FROM subscriptions')).rows).toHaveLength(1);
    expect(await subscription()).toMatchObject({ id: before.id, status: 'ACTIVE', plan_key: 'professional' });
  });

  it('checks DB timeout before success and expires old pending rows before a fresh checkout', async () => {
    const tx = await checkout();
    await root(`UPDATE mock_payment_transactions SET expires_at=now()-interval '1 second' WHERE id='${tx.id}'`);
    expect(await settle(tx)).toMatchObject({ status: 'EXPIRED', subscription_id: null });
    expect((await db.query('SELECT * FROM subscriptions')).rows).toHaveLength(0);
    const token = nextKey();
    const next = await checkout('starter', actor, token);
    await root(`UPDATE mock_payment_transactions SET expires_at=now()-interval '1 second' WHERE id='${next.id}'`);
    expect(await checkout('starter', actor, token)).toMatchObject({ id: next.id, status: 'EXPIRED' });
    const pending = await checkout();
    await root(`UPDATE mock_payment_transactions SET expires_at=now()-interval '1 second' WHERE id='${pending.id}'`);
    expect((await checkout('starter')).id).not.toBe(pending.id);
  });

  it('simulates PENDING without changing subscription and explicit EXPIRED without granting access', async () => {
    const tx = await checkout();
    expect(await settle(tx, 'PENDING')).toMatchObject({ id: tx.id, status: 'PENDING', subscription_id: null });
    expect((await db.query('SELECT * FROM subscriptions')).rows).toHaveLength(0);
    const expired = await settle(tx, 'EXPIRED');
    expect(expired).toMatchObject({ id: tx.id, status: 'EXPIRED', subscription_id: null });
    expect((await db.query('SELECT * FROM subscriptions')).rows).toHaveLength(0);
    expect(await settle(tx, 'EXPIRED')).toEqual(expired);
    await expect(settle(tx, 'PAID')).rejects.toThrow('Terminal transaction conflict');
  });

  it('serializes sequential competing requests via tenant lock, idempotency and unique pending index (not multi-connection concurrency)', async () => {
    const token = nextKey();
    const tx = await checkout('professional', actor, token);
    expect(await checkout('professional', actor, token)).toEqual(tx);
    expect(await checkout()).toEqual(tx);
    await expect(checkout('starter', actor, token)).rejects.toThrow('Idempotency plan conflict');
    await expect(checkout('starter')).rejects.toThrow('Pending checkout conflict');
    await expect(checkout('professional', teammate)).rejects.toThrow('Pending checkout conflict');
    await expect(db.query(`INSERT INTO mock_payment_transactions SELECT gen_random_uuid(),tenant_id,user_id,plan_key,plan_name,amount_minor,currency,period_days,status,expires_at,paid_at,subscription_id,gen_random_uuid(),initial_subscription_snapshot,initial_subscription_version,created_at FROM mock_payment_transactions WHERE id=$1`, [tx.id])).rejects.toThrow('mock_payment_one_pending');
    const definition = await value<string>("SELECT pg_get_functiondef('mock_payment_settle(uuid,uuid,text)'::regprocedure) result");
    expect(definition).toContain('FROM tenants WHERE id = tenant FOR UPDATE');
  });

  it('requires active unambiguous admins and scopes actors and owner-only RLS even without subscriptions', async () => {
    const tx = await checkout();
    await expect(settle(tx, 'PAID', otherActor)).rejects.toThrow('Transaction not found');
    await expect(settle(tx, 'PAID', teammate)).rejects.toThrow('Transaction not found');
    await asUser(otherActor);
    expect((await db.query('SELECT * FROM mock_payment_transactions')).rows).toHaveLength(0);
    await asUser(teammate);
    expect((await db.query('SELECT * FROM mock_payment_transactions')).rows).toHaveLength(0);
    await asUser();
    expect((await db.query('SELECT id FROM mock_payment_transactions')).rows).toEqual([{ id: tx.id }]);
    for (const role of ['OPERATOR', 'USER']) {
      await root(`UPDATE profiles SET role='${role}' WHERE user_id='${actor}'`);
      await expect(checkout()).rejects.toThrow('active admin');
      await asUser();
      expect((await db.query('SELECT * FROM mock_payment_transactions')).rows).toHaveLength(0);
    }
    await root(`UPDATE profiles SET role='TENANT_ADMIN',account_status='SUSPENDED' WHERE user_id='${actor}'`);
    await expect(checkout()).rejects.toThrow('active admin');
    await root(`UPDATE profiles SET account_status='ACTIVE' WHERE user_id='${actor}'; UPDATE tenants SET is_active=false WHERE id='${tenant}'`);
    await expect(checkout()).rejects.toThrow('active admin');
    await root(`UPDATE tenants SET is_active=true WHERE id='${tenant}'; INSERT INTO profiles(tenant_id,user_id,email,full_name,role) VALUES('${otherTenant}','${actor}','duplicate@example.com','Duplicate','TENANT_ADMIN')`);
    await expect(checkout()).rejects.toThrow('Exactly one');
  });

  it('rejects absent custom Business quotes without changing unknown quotas', async () => {
    await expect(checkout('business')).rejects.toThrow('Explicit positive quote');
    await root('UPDATE mock_payment_settings SET business_amount_minor=123456');
    expect(await checkout('business')).toMatchObject({ amount_minor: 123456 });
    await asUser();
    expect(await value("SELECT jsonb_build_object('stations',max_stations,'events',max_events) result FROM plan_catalog WHERE plan_key='business'")).toEqual({ stations: null, events: null });
  });

  it('rejects inactive/unknown plans, invalid statuses and missing idempotency', async () => {
    await expect(checkout('unknown')).rejects.toThrow('Active plan');
    await root("UPDATE plan_catalog SET is_active=false WHERE plan_key='professional'");
    await expect(checkout()).rejects.toThrow('Active plan');
    await expect(value('SELECT mock_payment_checkout($1,$2,NULL) result', [actor, 'starter'])).rejects.toThrow('Idempotency key');
    const tx = await checkout('starter');
    await expect(settle(tx, 'UNKNOWN')).rejects.toThrow('Invalid terminal');
  });

  it.each([false, true])('rejects stale checkout after later subscription change (existing=%s) without mutation', async existing => {
    if (existing) await root(`INSERT INTO subscriptions(tenant_id,plan_key,status,payment_verified) VALUES('${tenant}','starter','ACTIVE',true)`);
    const tx = await checkout();
    await root(`INSERT INTO subscriptions(tenant_id,plan_key,status,payment_verified) VALUES('${tenant}','business','ACTIVE',true) ON CONFLICT(tenant_id) DO UPDATE SET plan_key='business'`);
    const before = await subscription();
    await expect(settle(tx)).rejects.toThrow('Subscription changed');
    expect(await subscription()).toEqual(before);
    expect(await value<string>('SELECT status result FROM mock_payment_transactions WHERE id=$1', [tx.id])).toBe('PENDING');
  });

  it('also detects a subscription version change when the visible snapshot is unchanged', async () => {
    await root(`INSERT INTO subscriptions(tenant_id,plan_key,status) VALUES('${tenant}','starter','EXPIRED')`);
    const tx = await checkout();
    const before = await subscription();
    await root('ALTER TABLE subscriptions DISABLE TRIGGER set_subscriptions_timestamp; UPDATE subscriptions SET plan_key=plan_key; ALTER TABLE subscriptions ENABLE TRIGGER set_subscriptions_timestamp');
    expect(await subscription()).toEqual(before);
    await expect(settle(tx)).rejects.toThrow('Subscription changed');
  });

  it('rolls back payment and subscription when audit insert fails', async () => {
    const tx = await checkout();
    await root(`CREATE FUNCTION reject_mock_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='mock_payment.paid' THEN RAISE EXCEPTION 'audit unavailable'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER reject_mock_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_mock_audit()`);
    try {
      await expect(settle(tx)).rejects.toThrow('audit unavailable');
      expect((await db.query('SELECT * FROM subscriptions')).rows).toHaveLength(0);
      expect(await value<string>('SELECT status result FROM mock_payment_transactions WHERE id=$1', [tx.id])).toBe('PENDING');
      expect(await value<number>("SELECT count(*)::int result FROM audit_logs WHERE action='mock_payment.activation'")).toBe(0);
    } finally { await root('DROP TRIGGER reject_mock_audit ON audit_logs; DROP FUNCTION reject_mock_audit()'); }
  });

  it.each(["enabled=false", "environment='production'", 'period_days=NULL', 'checkout_ttl_minutes=NULL', 'activation_mode=NULL'])('fails closed for %s and revokes mock benefits including forged verified/trial flags', async config => {
    const paid = await settle(await checkout());
    await root(`UPDATE subscriptions SET payment_verified=true,status='TRIALING' WHERE id='${paid.subscription_id}'; UPDATE mock_payment_settings SET ${config}`);
    expect(await value<boolean>('SELECT mock_payments_enabled() result')).toBe(false);
    await expect(checkout('starter')).rejects.toThrow('disabled');
    await expect(settle(paid)).rejects.toThrow('disabled');
    await asUser();
    expect(await value('SELECT effective_entitlement_context() result')).toMatchObject({ active: false });
    expect(await value('SELECT auth_tenant_id() result')).toBeNull();
  });

  it('requires a matching paid transaction and preserves normal verified and trial sources', async () => {
    const tx = await checkout();
    await root(`INSERT INTO subscriptions(tenant_id,plan_key,status,payment_source,provider_reference,payment_verified) VALUES('${tenant}','professional','ACTIVE','mock_payment','mock:${tx.id}',true)`);
    await asUser();
    expect(await value('SELECT auth_tenant_id() result')).toBeNull();
    for (const [status, verified] of [['ACTIVE', true], ['TRIALING', false]] as const) {
      await root(`UPDATE mock_payment_settings SET enabled=false; UPDATE subscriptions SET payment_source='live_provider',status='${status}',payment_verified=${verified}`);
      await asUser();
      expect(await value('SELECT auth_tenant_id() result')).toBe(tenant);
      expect(await value('SELECT effective_entitlement_context() result')).toMatchObject({ active: true });
    }
  });

  it('downgrades Business without deleting operators and revokes expired benefits until a new paid activation', async () => {
    const operatorId = '77777777-7777-4777-8777-777777777777';
    await root(`UPDATE mock_payment_settings SET business_amount_minor=123000;
      INSERT INTO profiles(tenant_id,user_id,email,full_name,role)
      VALUES('${tenant}','${operatorId}','operator@example.invalid','Test operator','OPERATOR')`);
    await settle(await checkout('business'));
    await asUser();
    expect(await value('SELECT effective_entitlement_context() result')).toMatchObject({ active: true, features: { team: true, printer: true } });
    await root('SELECT 1');
    await settle(await checkout('professional'));
    await asUser();
    expect(await value('SELECT effective_entitlement_context() result')).toMatchObject({ active: true, features: { team: false, printer: true } });
    expect(await value<number>('SELECT count(*)::int result FROM profiles WHERE user_id=$1', [operatorId])).toBe(1);
    await root("UPDATE subscriptions SET expires_at='2000-01-01'");
    await asUser();
    expect(await value('SELECT effective_entitlement_context() result')).toMatchObject({ active: false });
    expect(await value('SELECT auth_tenant_id() result')).toBeNull();
    await root('SELECT 1');
    await settle(await checkout('professional'));
    await asUser();
    expect(await value('SELECT effective_entitlement_context() result')).toMatchObject({ active: true, features: { team: false, printer: true } });
    expect(await value<string>('SELECT role result FROM profiles WHERE user_id=$1', [actor])).toBe('TENANT_ADMIN');
    expect(await value<number>('SELECT count(*)::int result FROM profiles WHERE user_id=$1', [operatorId])).toBe(1);
  });

  it('rejects missing or unknown configuration and supports only the three explicit nonproduction environments', async () => {
    for (const environment of ['development', 'test', 'staging']) {
      await root(`UPDATE mock_payment_settings SET environment='${environment}'`);
      expect(await value('SELECT mock_payments_enabled() result')).toBe(true);
    }
    await root("UPDATE mock_payment_settings SET environment='preview'");
    expect(await value('SELECT mock_payments_enabled() result')).toBe(false);
    await root('DELETE FROM mock_payment_settings');
    expect(await value('SELECT mock_payments_enabled() result')).toBe(false);
    await expect(checkout()).rejects.toThrow('disabled');
    await root('INSERT INTO mock_payment_settings DEFAULT VALUES');
  });

  it('keeps setup placeholder-gated and rolled back by default', async () => {
    const setup = await readFile(resolve(__dirname, '../../../supabase/scripts/mock-payment-setup.sql'), 'utf8');
    expect(setup.trim().endsWith('ROLLBACK;')).toBe(true);
    expect(setup).not.toMatch(/\bCOMMIT\s*;/i);
    try { await expect(db.exec(setup)).rejects.toThrow('Explicit isolated test-project'); }
    finally { await db.exec('ROLLBACK'); }
    expect(await value('SELECT mock_payments_enabled() result')).toBe(true);
  });

  it('returns safe overview config, catalog eligibility, expired subscription and at most 50 owned transactions', async () => {
    await root(`INSERT INTO subscriptions(tenant_id,plan_key,status) VALUES('${tenant}','starter','EXPIRED')`);
    for (let i = 0; i < 52; i++) await settle(await checkout('starter'), 'CANCELLED');
    await settle(await checkout('starter', otherActor), 'FAILED', otherActor);
    const overview = await value<{ config: { checkout_enabled: boolean }; plans: { plan_key: string; quote_amount_minor: number | null; checkout_eligible: boolean }[]; subscription: { status: string }; transactions: Tx[] }>('SELECT mock_payment_overview($1) result', [actor]);
    expect(overview.config.checkout_enabled).toBe(true);
    expect(overview.subscription.status).toBe('EXPIRED');
    expect(overview.transactions).toHaveLength(50);
    expect(overview.plans.find(p => p.plan_key === 'business')).toMatchObject({ quote_amount_minor: null, checkout_eligible: false });
    expect(overview.plans.find(p => p.plan_key === 'starter')).toMatchObject({ quote_amount_minor: 99000, checkout_eligible: true });
    await root('UPDATE mock_payment_settings SET enabled=false');
    expect(await value('SELECT mock_payment_overview($1) result', [actor])).toMatchObject({ config: { checkout_enabled: false } });
  });
});
