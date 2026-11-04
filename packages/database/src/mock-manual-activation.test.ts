import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const db = new PGlite();
const tenant = '11111111-1111-4111-8111-111111111111';
const otherTenant = '22222222-2222-4222-8222-222222222222';
const buyer = '33333333-3333-4333-8333-333333333333';
const admin = '44444444-4444-4444-8444-444444444444';
const otherAdmin = '55555555-5555-4555-8555-555555555555';
const operator = '66666666-6666-4666-8666-666666666666';
let key = 0;
type Tx = { id: string; user_id: string; status: string; activation_status: string; activated_by: string | null;
  activated_at: string | null; subscription_id: string | null; amount_minor: number; period_days: number;
  activation_subscription_snapshot: Record<string, unknown> | null; activation_subscription_version: string | null };
const nextKey = () => `aaaaaaaa-aaaa-4aaa-8aaa-${String(++key).padStart(12, '0')}`;
async function value<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<{ result: T }>(sql, params)).rows[0].result;
}
const checkout = (plan = 'professional', actor = buyer, token = nextKey()) => value<Tx>('SELECT mock_payment_checkout($1,$2,$3) result', [actor, plan, token]);
const settle = (tx: Tx, status = 'PAID', actor = buyer) => value<Tx>('SELECT mock_payment_settle($1,$2,$3) result', [actor, tx.id, status]);
const activate = (tx: Tx, actor = admin) => value<Tx>('SELECT mock_payment_activate($1,$2) result', [actor, tx.id]);
const overview = (actor = buyer) => value<{ config: Record<string, unknown>; plans: Record<string, unknown>[]; subscription: Record<string, unknown> | null; transactions: Tx[]; can_activate: boolean }>('SELECT mock_payment_overview($1) result', [actor]);
const subscription = () => value('SELECT (SELECT to_jsonb(s) FROM subscriptions s WHERE tenant_id=$1) result', [tenant]);
const transaction = (tx: Tx) => value<Tx>('SELECT to_jsonb(t) result FROM mock_payment_transactions t WHERE id=$1', [tx.id]);
async function root(sql: string) { await db.exec(`RESET ROLE; ${sql}; SET ROLE service_role`); }
async function asUser(actor = buyer) { await db.exec(`RESET ROLE; SET request.jwt.claim.sub='${actor}'; SET ROLE authenticated`); }
async function fixtures(mode = 'replace_from_activation') {
  await root(`TRUNCATE tenants CASCADE;
    INSERT INTO tenants(id,name,slug) VALUES('${tenant}','Tenant','tenant'),('${otherTenant}','Other','other');
    INSERT INTO profiles(tenant_id,user_id,email,full_name,role) VALUES
      ('${tenant}','${buyer}','buyer@example.com','Buyer','USER'),
      ('${tenant}','${admin}','admin@example.com','Admin','TENANT_ADMIN'),
      ('${otherTenant}','${otherAdmin}','other@example.com','Other','PLATFORM_OWNER'),
      ('${tenant}','${operator}','operator@example.com','Operator','OPERATOR');
    UPDATE mock_payment_settings SET enabled=true,environment='test',period_days=30,checkout_ttl_minutes=15,activation_mode='${mode}',business_amount_minor=NULL;
    UPDATE plan_catalog SET is_active=true;
    UPDATE plan_catalog SET price_minor=299000,display_name='Professional' WHERE plan_key='professional'`);
}
let legacy: { before: Record<string, unknown>; after: Record<string, unknown>; tx: Tx; valid: boolean; audits: number; config: Record<string, unknown> };
let defaults: Record<string, unknown>;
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
  const files = (await readdir(path)).filter(name => /^0(0[2-9]|1[0-9]|2[0-3])_.*\.sql$/.test(name)).sort();
  expect(files).toHaveLength(22);
  for (const file of files) {
    if (file.startsWith('023_')) {
      defaults = await value('SELECT to_jsonb(c) result FROM mock_payment_settings c');
      await fixtures('replace_from_payment');
      const tx = await checkout('professional', admin);
      await settle(tx, 'PAID', admin);
      const before = await subscription();
      await db.exec('RESET ROLE');
      await db.exec(await readFile(resolve(path, file), 'utf8'));
      const paid = await transaction(tx);
      legacy = { before, after: await subscription(), tx: paid,
        valid: await value<boolean>('SELECT mock_payment_subscription_valid($1,$2,$3,$4) result', [paid.subscription_id, tenant, 'professional', `mock:${tx.id}`]),
        audits: await value<number>("SELECT count(*)::int result FROM audit_logs WHERE action='mock_payment.legacy_review'"),
        config: await value('SELECT to_jsonb(c) result FROM mock_payment_settings c') };
    } else {
      await db.exec(await readFile(resolve(path, file), 'utf8'));
      if (file.startsWith('017_')) await db.exec('GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO authenticated,service_role');
    }
  }
});
beforeEach(() => fixtures());
afterAll(() => db.close());

describe('manual mock SaaS approval PAY01-20 (single-connection sequential serialization)', () => {
  it('PAY01: USER purchases authoritative SaaS quote without admin or role changes', async () => {
    const tx = await checkout();
    expect(tx).toMatchObject({ user_id: buyer, status: 'PENDING', activation_status: 'NOT_PAID', amount_minor: 299000, period_days: 30 });
    expect(await subscription()).toBeNull();
    expect(await value<string>('SELECT role result FROM profiles WHERE user_id=$1', [buyer])).toBe('USER');
    await expect(checkout('business')).rejects.toThrow('Pending checkout conflict');
    await settle(tx, 'CANCELLED');
    await expect(checkout('business')).rejects.toThrow('Explicit positive quote');
    await root('UPDATE mock_payment_settings SET business_amount_minor=123456');
    expect(await checkout('business')).toMatchObject({ amount_minor: 123456 });
  });

  it('PAY02: PAID remains undated pending activation and grants no entitlement', async () => {
    const paid = await settle(await checkout());
    expect(paid).toMatchObject({ status: 'PAID', activation_status: 'PENDING_ACTIVATION', activated_by: null, activated_at: null });
    expect(paid.activation_subscription_snapshot).toMatchObject({ id: paid.subscription_id, status: 'PENDING_ACTIVATION' });
    expect(paid.activation_subscription_version).toBeTruthy();
    expect(await subscription()).toMatchObject({ status: 'PENDING_ACTIVATION', payment_source: 'mock_payment', provider_reference: `mock-pending:${paid.id}`,
      payment_verified: false, current_period_start: null, current_period_end: null, expires_at: null });
    expect(await settle(paid)).toEqual(paid);
    expect(await value('SELECT effective_entitlement_context($1) result', [tenant])).toMatchObject({ active: false });
    await asUser(admin);
    expect(await value('SELECT auth_tenant_id() result')).toBeNull();
  });

  it('PAY03: different same-tenant admin approves buyer using stored price and duration', async () => {
    const paid = await settle(await checkout());
    await root("UPDATE mock_payment_settings SET period_days=7; UPDATE plan_catalog SET price_minor=999999 WHERE plan_key='professional'");
    const active = await activate(paid);
    expect(active).toMatchObject({ status: 'PAID', activation_status: 'ACTIVE', activated_by: admin, amount_minor: 299000, period_days: 30 });
    const sub = await subscription();
    expect(sub).toMatchObject({ status: 'ACTIVE', payment_source: 'mock_payment', provider_reference: `mock:${paid.id}`, payment_verified: false });
    expect(Date.parse(sub.current_period_end as string) - Date.parse(sub.current_period_start as string)).toBe(30 * 86400000);
    expect(sub.current_period_start).toBe(active.activated_at);
    expect(await value('SELECT payload result FROM audit_logs WHERE action=\'mock_payment.activation\'')).toMatchObject({ before: { status: 'PENDING_ACTIVATION' }, after: { status: 'ACTIVE' }, transaction_id: paid.id });
    expect(await value('SELECT actor_id result FROM audit_logs WHERE action=\'mock_payment.activation\'')).toBe(admin);
    await asUser(admin);
    expect(await value('SELECT effective_entitlement_context() result')).toMatchObject({ active: true, plan_key: 'professional' });
  });

  it('PAY04: buyer cannot approve, admin cannot settle another buyer, cross-tenant approval denied', async () => {
    const tx = await checkout();
    await expect(settle(tx, 'PAID', admin)).rejects.toThrow('Transaction not found');
    const paid = await settle(tx);
    await expect(activate(paid, buyer)).rejects.toThrow('active admin');
    await expect(activate(paid, otherAdmin)).rejects.toThrow('Transaction not found');
    expect((await transaction(paid)).activation_status).toBe('PENDING_ACTIVATION');
  });

  it('PAY05: production/disabled/missing configuration fails closed even after approval', async () => {
    const paid = await settle(await checkout());
    await activate(paid);
    for (const config of ['enabled=false', "environment='production'", 'period_days=NULL', 'checkout_ttl_minutes=NULL', 'activation_mode=NULL']) {
      await root(`UPDATE mock_payment_settings SET enabled=true,environment='test',period_days=30,checkout_ttl_minutes=15,activation_mode='replace_from_activation'; UPDATE mock_payment_settings SET ${config}`);
      expect(await value('SELECT mock_payments_enabled() result')).toBe(false);
      await expect(checkout('starter')).rejects.toThrow('disabled');
      await expect(settle(paid)).rejects.toThrow('disabled');
      await expect(activate(paid)).rejects.toThrow('disabled');
      await expect(value('SELECT mock_payment_approval_queue($1) result', [admin])).rejects.toThrow('disabled');
      expect(await value('SELECT effective_entitlement_context($1) result', [tenant])).toMatchObject({ active: false });
    }
    await root('DELETE FROM mock_payment_settings');
    expect(await value('SELECT mock_payments_enabled() result')).toBe(false);
    await root('INSERT INTO mock_payment_settings DEFAULT VALUES');
  });

  it('PAY06: nonpaid terminal states never activate or create subscriptions', async () => {
    for (const status of ['PENDING', 'FAILED', 'CANCELLED', 'EXPIRED']) {
      const tx = await checkout();
      const result = await settle(tx, status);
      expect(result.activation_status).toBe('NOT_PAID');
      await expect(activate(result)).rejects.toThrow('Paid pending activation');
      expect(await subscription()).toBeNull();
      if (status === 'PENDING') await settle(tx, 'CANCELLED');
      else {
        expect(await settle(tx, status)).toEqual(result);
        await expect(settle(tx)).rejects.toThrow('Terminal transaction conflict');
      }
    }
  });

  it('PAY07: repeat approval returns original evidence without extending dates or duplicate audit', async () => {
    const paid = await settle(await checkout());
    const active = await activate(paid);
    const before = await subscription();
    expect(await activate(paid)).toEqual(active);
    expect(await subscription()).toEqual(before);
    expect(await value<number>("SELECT count(*)::int result FROM audit_logs WHERE action='mock_payment.activation'")).toBe(1);
    expect(await settle(paid)).toEqual(active);
  });

  it('PAY08: sequential competing paid snapshots cannot overwrite first approval', async () => {
    const first = await settle(await checkout());
    const second = await settle(await checkout('starter'));
    await activate(first);
    const before = await subscription();
    await expect(activate(second)).rejects.toThrow('Subscription changed');
    expect(await subscription()).toEqual(before);
    expect((await transaction(second)).activation_status).toBe('PENDING_ACTIVATION');
    expect(await activate(first)).toMatchObject({ activation_status: 'ACTIVE' });
  });

  it('PAY09: PAID against existing ACTIVE subscription changes no field or version', async () => {
    await root(`INSERT INTO subscriptions(tenant_id,plan_key,status,current_period_start,current_period_end,payment_verified,payment_source)
      VALUES('${tenant}','starter','ACTIVE',now(),now()+interval '90 days',true,'live_provider')`);
    const before = await subscription();
    const version = await value('SELECT xmin::text result FROM subscriptions');
    const paid = await settle(await checkout());
    expect(await subscription()).toEqual(before);
    expect(await value('SELECT xmin::text result FROM subscriptions')).toBe(version);
    expect(paid.subscription_id).toBe(before.id);
    expect(paid.activation_subscription_snapshot).toEqual(before);
    await activate(paid);
    expect(await subscription()).toMatchObject({ id: before.id, plan_key: 'professional', status: 'ACTIVE' });
  });

  it('PAY10: preserves INITIAL checkout snapshot and rejects changes before settlement', async () => {
    await root(`INSERT INTO subscriptions(tenant_id,plan_key,status) VALUES('${tenant}','starter','EXPIRED')`);
    const before = await subscription();
    const tx = await checkout();
    await root("UPDATE subscriptions SET plan_key='business'");
    const changed = await subscription();
    const paid = await settle(tx);
    expect(paid.activation_subscription_snapshot).toEqual(before);
    await expect(activate(paid)).rejects.toThrow('Subscription changed');
    expect(await subscription()).toEqual(changed);
  });

  it('PAY11: version-only stale subscription mutation is detected at approval', async () => {
    const paid = await settle(await checkout());
    const before = await subscription();
    await root('ALTER TABLE subscriptions DISABLE TRIGGER set_subscriptions_timestamp; UPDATE subscriptions SET plan_key=plan_key; ALTER TABLE subscriptions ENABLE TRIGGER set_subscriptions_timestamp');
    expect(await subscription()).toEqual(before);
    await expect(activate(paid)).rejects.toThrow('Subscription changed');
    expect((await transaction(paid)).activated_at).toBeNull();
  });

  it('PAY12: activation audit failure atomically rolls back subscription and approval evidence', async () => {
    const paid = await settle(await checkout());
    const before = await subscription();
    await root(`CREATE FUNCTION reject_manual_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      IF NEW.action='mock_payment.activation' THEN RAISE EXCEPTION 'audit unavailable'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER reject_manual_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_manual_audit()`);
    try {
      await expect(activate(paid)).rejects.toThrow('audit unavailable');
      expect(await subscription()).toEqual(before);
      expect(await transaction(paid)).toEqual(paid);
      expect(await value<number>("SELECT count(*)::int result FROM audit_logs WHERE action='mock_payment.activation'")).toBe(0);
    } finally { await root('DROP TRIGGER reject_manual_audit ON audit_logs; DROP FUNCTION reject_manual_audit()'); }
    expect(await activate(paid)).toMatchObject({ activation_status: 'ACTIVE' });
  });

  it('PAY13: migration preserves legacy history but never infers approval from old autoactivation', async () => {
    expect(legacy.after).toEqual(legacy.before);
    expect(legacy.tx).toMatchObject({ status: 'PAID', activation_status: 'LEGACY_REVIEW', activated_at: null, activated_by: null });
    expect(legacy.valid).toBe(false);
    expect(legacy.audits).toBe(1);
    expect(legacy.config).toMatchObject({ activation_mode: 'replace_from_activation', period_days: 30 });
    const paid = await settle(await checkout());
    await root(`UPDATE mock_payment_transactions SET activation_status='LEGACY_REVIEW' WHERE id='${paid.id}'`);
    await expect(activate(paid)).rejects.toThrow('Paid pending activation');
    expect(await value<Tx[]>('SELECT mock_payment_approval_queue($1) result', [admin])).toMatchObject([{ activation_status: 'LEGACY_REVIEW' }]);
  });

  it('PAY14: settings defaults and public RPC privileges remain restricted', async () => {
    expect(defaults).toMatchObject({ enabled: false, environment: 'production', activation_mode: null, period_days: null });
    for (const role of ['authenticated', 'anon']) {
      await db.exec(`RESET ROLE; SET ROLE ${role}`);
      for (const sql of [`SELECT mock_payment_checkout('${buyer}','starter',gen_random_uuid())`,
        `SELECT mock_payment_settle('${buyer}',gen_random_uuid(),'PAID')`, `SELECT mock_payment_activate('${admin}',gen_random_uuid())`,
        `SELECT mock_payment_approval_queue('${admin}')`, `SELECT mock_payment_overview('${buyer}')`,
        `SELECT mock_payment_buyer_tenant('${buyer}')`, `SELECT mock_payment_admin_tenant('${admin}')`,
        'SELECT * FROM mock_payment_settings', 'UPDATE mock_payment_settings SET enabled=true']) {
        await expect(db.exec(sql)).rejects.toThrow('permission denied');
      }
    }
    await root("UPDATE mock_payment_settings SET activation_mode='replace_from_activation'");
    await expect(root("UPDATE mock_payment_settings SET activation_mode='replace_from_payment'")).rejects.toThrow('check constraint');
  });

  it('PAY15: source validity rejects forged flags/reference before approval, preserves other sources', async () => {
    const paid = await settle(await checkout());
    await root(`UPDATE subscriptions SET status='TRIALING',payment_verified=true,provider_reference='mock:${paid.id}'`);
    expect(await value('SELECT effective_entitlement_context($1) result', [tenant])).toMatchObject({ active: false });
    for (const [status, verified] of [['ACTIVE', true], ['TRIALING', false]] as const) {
      await root(`UPDATE subscriptions SET status='${status}',payment_verified=${verified},payment_source='live_provider'; UPDATE mock_payment_settings SET enabled=false`);
      expect(await value('SELECT effective_entitlement_context($1) result', [tenant])).toMatchObject({ active: true });
    }
  });

  it('PAY16: downgrade retains operators, roles and records while replacing benefits only at approval', async () => {
    await root('UPDATE mock_payment_settings SET business_amount_minor=123000');
    await activate(await settle(await checkout('business')));
    const old = await subscription();
    const paid = await settle(await checkout());
    expect(await subscription()).toEqual(old);
    expect(await value('SELECT effective_entitlement_context($1) result', [tenant])).toMatchObject({ active: true, features: { team: true } });
    await activate(paid);
    expect(await value('SELECT effective_entitlement_context($1) result', [tenant])).toMatchObject({ active: true, features: { team: false } });
    expect(await value<string>('SELECT role result FROM profiles WHERE user_id=$1', [buyer])).toBe('USER');
    expect(await value<string>('SELECT role result FROM profiles WHERE user_id=$1', [operator])).toBe('OPERATOR');
    expect(await value<number>('SELECT count(*)::int result FROM mock_payment_transactions')).toBe(2);
    await root("UPDATE subscriptions SET expires_at='2000-01-01'");
    expect(await value('SELECT effective_entitlement_context($1) result', [tenant])).toMatchObject({ active: false });
  });

  it('PAY17: own-buyer/admin RLS works unsubscribed and never expands USER operational scope', async () => {
    const tx = await checkout();
    await asUser();
    expect((await db.query('SELECT id FROM mock_payment_transactions')).rows).toEqual([{ id: tx.id }]);
    expect(await value('SELECT auth_tenant_id() result')).toBeNull();
    expect((await db.query('SELECT * FROM profiles WHERE tenant_id=$1', [otherTenant])).rows).toHaveLength(0);
    await asUser(admin);
    expect((await db.query('SELECT id FROM mock_payment_transactions')).rows).toEqual([{ id: tx.id }]);
    for (const actor of [otherAdmin, operator]) {
      await asUser(actor);
      expect((await db.query('SELECT * FROM mock_payment_transactions')).rows).toHaveLength(0);
    }
    await root('SELECT 1');
    await settle(tx);
    await asUser();
    expect((await db.query('SELECT * FROM subscriptions')).rows).toHaveLength(1);
    await asUser(otherAdmin);
    expect((await db.query('SELECT * FROM subscriptions')).rows).toHaveLength(0);
  });

  it('PAY18: overview retains raw contract, queue only same-tenant admin pending rows', async () => {
    const paid = await settle(await checkout());
    const foreign = await settle(await checkout('starter', otherAdmin), 'PAID', otherAdmin);
    const userView = await overview();
    expect(Object.keys(userView).sort()).toEqual(['can_activate', 'config', 'plans', 'subscription', 'transactions']);
    expect(userView).toMatchObject({ can_activate: false, config: { activation_mode: 'replace_from_activation' }, subscription: { status: 'PENDING_ACTIVATION' } });
    expect(userView.transactions.map(tx => tx.id)).toEqual([paid.id]);
    expect((await overview(admin)).can_activate).toBe(true);
    expect(await value<Tx[]>('SELECT mock_payment_approval_queue($1) result', [admin])).toEqual([paid]);
    expect(await value<Tx[]>('SELECT mock_payment_approval_queue($1) result', [otherAdmin])).toEqual([foreign]);
    await expect(value('SELECT mock_payment_approval_queue($1) result', [buyer])).rejects.toThrow('active admin');
    await activate(paid);
    expect(await value('SELECT mock_payment_approval_queue($1) result', [admin])).toEqual([]);
    await root(`UPDATE profiles SET role='USER' WHERE user_id='${admin}'`);
    expect((await overview(admin)).can_activate).toBe(false);
  });

  it('PAY19: idempotency, pending uniqueness, timeout and validation remain enforced', async () => {
    const token = nextKey();
    const tx = await checkout('professional', buyer, token);
    expect(await checkout('professional', buyer, token)).toEqual(tx);
    expect(await checkout()).toEqual(tx);
    await expect(checkout('starter', buyer, token)).rejects.toThrow('Idempotency plan conflict');
    await expect(checkout('starter')).rejects.toThrow('Pending checkout conflict');
    await expect(checkout('professional', admin)).rejects.toThrow('Pending checkout conflict');
    await expect(db.query(`INSERT INTO mock_payment_transactions(tenant_id,user_id,plan_key,plan_name,amount_minor,currency,period_days,expires_at,idempotency_key)
      VALUES($1,$2,'starter','Starter',100,'IDR',30,now()+interval '1 hour',gen_random_uuid())`, [tenant, buyer])).rejects.toThrow('mock_payment_one_pending');
    await root(`UPDATE mock_payment_transactions SET expires_at=now()-interval '1 second' WHERE id='${tx.id}'`);
    expect(await settle(tx)).toMatchObject({ status: 'EXPIRED', activation_status: 'NOT_PAID' });
    expect(await subscription()).toBeNull();
    await expect(checkout('unknown')).rejects.toThrow('Active plan');
    await expect(value('SELECT mock_payment_checkout($1,$2,NULL) result', [buyer, 'starter'])).rejects.toThrow('Idempotency key');
    const next = await checkout();
    await expect(settle(next, 'UNKNOWN')).rejects.toThrow('Invalid terminal');
  });

  it('PAY20: approval revalidates active buyer/admin/tenant/plan and unambiguous buyer scope', async () => {
    await expect(checkout('starter', operator)).rejects.toThrow('active buyer');
    const paid = await settle(await checkout());
    for (const [change, restore, error] of [
      [`UPDATE profiles SET account_status='SUSPENDED' WHERE user_id='${buyer}'`, `UPDATE profiles SET account_status='ACTIVE' WHERE user_id='${buyer}'`, 'active buyer'],
      [`UPDATE profiles SET account_status='SUSPENDED' WHERE user_id='${admin}'`, `UPDATE profiles SET account_status='ACTIVE' WHERE user_id='${admin}'`, 'active admin'],
      [`UPDATE tenants SET is_active=false WHERE id='${tenant}'`, `UPDATE tenants SET is_active=true WHERE id='${tenant}'`, 'active admin'],
      ["UPDATE plan_catalog SET is_active=false WHERE plan_key='professional'", "UPDATE plan_catalog SET is_active=true WHERE plan_key='professional'", 'Active plan'],
    ]) {
      await root(change);
      await expect(activate(paid)).rejects.toThrow(error);
      await root(restore);
    }
    await root(`INSERT INTO profiles(tenant_id,user_id,email,full_name,role) VALUES('${otherTenant}','${buyer}','duplicate@example.com','Duplicate','USER')`);
    await expect(checkout()).rejects.toThrow('Exactly one');
    await expect(activate(paid)).rejects.toThrow('Exactly one');
    expect((await transaction(paid)).activation_status).toBe('PENDING_ACTIVATION');
  });
});
