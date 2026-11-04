import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const db = new PGlite();
const tenant = '11111111-1111-4111-8111-111111111111';
const otherTenant = '22222222-2222-4222-8222-222222222222';
const user = '33333333-3333-4333-8333-333333333333';
const event = '44444444-4444-4444-8444-444444444444';
const station = '55555555-5555-4555-8555-555555555555';

async function asUser(id = user) {
  await db.exec(`RESET ROLE; SET request.jwt.claim.sub='${id}'; SET ROLE authenticated;`);
}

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
  const migrations = ['002_tenants','003_users','004_events','005_stations','006_devices','007_templates','008_sessions','009_photos','010_public_tokens','011_print_jobs','012_sync_jobs','013_audit_logs','014_rls','015_add_user_role','016_operational_mutations','017_operational_storage'];
  for (const name of migrations) await db.exec(await readFile(resolve(__dirname, '../../../supabase/migrations', `${name}.sql`), 'utf8'));
  await db.exec('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role');
  await db.exec(await readFile(resolve(__dirname, '../../../supabase/migrations/018_business_layer.sql'), 'utf8'));
  await db.exec(await readFile(resolve(__dirname, '../../../supabase/migrations/019_subscription_entitlements.sql'), 'utf8'));
  await db.exec(await readFile(resolve(__dirname, '../../../supabase/migrations/020_authorization_mutation_boundary.sql'), 'utf8'));
  await db.exec(await readFile(resolve(__dirname, '../../../supabase/migrations/021_rls_active_context.sql'), 'utf8'));
});

beforeEach(async () => {
  await db.exec(`RESET ROLE; RESET request.jwt.claim.sub; TRUNCATE tenants CASCADE;
    INSERT INTO tenants(id,name,slug) VALUES('${tenant}','Tenant','tenant'),('${otherTenant}','Other','other');
    INSERT INTO profiles(tenant_id,user_id,email,full_name,role) VALUES('${tenant}','${user}','operator@example.com','Operator','OPERATOR');
    INSERT INTO events(id,tenant_id,name,code,start_date,end_date) VALUES('${event}','${tenant}','Event','EVENT',now(),now()+interval '1 day');
    INSERT INTO stations(id,tenant_id,event_id,name) VALUES('${station}','${tenant}','${event}','Booth');
    SET request.jwt.claim.sub='${user}'; SET ROLE authenticated;`);
});

afterAll(() => db.close());

describe('subscription entitlements', () => {
  it('rejects missing prerequisite migrations before creating subscription tables', async () => {
    const incomplete = new PGlite();
    try {
      const migration = await readFile(resolve(__dirname, '../../../supabase/migrations/019_subscription_entitlements.sql'), 'utf8');
      await expect(incomplete.exec(migration)).rejects.toThrow('Migration 019 requires migration 018_business_layer.sql');
      const tables = await incomplete.query<{ table_name: string | null }>("SELECT to_regclass('public.plan_catalog')::text table_name");
      expect(tables.rows[0].table_name).toBeNull();
    } finally {
      await incomplete.close();
    }
  });

  it('seeds authoritative pricing and feature entitlements', async () => {
    const rows = await db.query<{ plan_key: string; price_minor: number | null; max_stations: number | null; feature_printer: boolean; feature_advanced_analytics: boolean; feature_custom_domain: boolean }>('SELECT plan_key,price_minor,max_stations,feature_printer,feature_advanced_analytics,feature_custom_domain FROM plan_catalog ORDER BY plan_key');
    expect(rows.rows).toEqual([
      { plan_key: 'business', price_minor: null, max_stations: null, feature_printer: true, feature_advanced_analytics: true, feature_custom_domain: true },
      { plan_key: 'professional', price_minor: 299000, max_stations: 5, feature_printer: true, feature_advanced_analytics: true, feature_custom_domain: false },
      { plan_key: 'starter', price_minor: 99000, max_stations: 1, feature_printer: false, feature_advanced_analytics: false, feature_custom_domain: false },
    ]);
  });

  it('returns active plan features and fails closed after expiry', async () => {
    await db.exec("RESET ROLE; SET app.environment='dev'; SET ROLE service_role;");
    await db.query('SELECT test_set_subscription($1,$2,$3,$4::timestamptz)', [tenant, 'professional', 'ACTIVE', null]);
    await asUser();
    const active = (await db.query<{ result: { active: boolean; plan_key: string; max_stations: number; features: { printer: boolean; advanced_analytics: boolean } } }>('SELECT effective_entitlement_context() result')).rows[0].result;
    expect(active).toMatchObject({ active: true, plan_key: 'professional', max_stations: 5, features: { printer: true, advanced_analytics: true } });
    await db.exec("RESET ROLE; SET app.environment='dev'; SET ROLE service_role;");
    await db.query('SELECT test_set_subscription($1,$2,$3,$4::timestamptz)', [tenant, 'professional', 'ACTIVE', '2000-01-01T00:00:00Z']);
    await asUser();
    expect((await db.query<{ result: { active: boolean; features: { printer: boolean } } }>('SELECT effective_entitlement_context() result')).rows[0].result).toMatchObject({ active: false, features: { printer: false } });
  });

  it('denies direct authenticated writes and enforces tenant-scoped assignments', async () => {
    await expect(db.exec(`INSERT INTO subscriptions(tenant_id,plan_key,status) VALUES('${tenant}','starter','ACTIVE')`)).rejects.toThrow('permission denied');
    await expect(db.exec(`INSERT INTO operator_assignments(tenant_id,profile_id,event_id,station_id) VALUES('${otherTenant}',(SELECT id FROM profiles LIMIT 1),'${event}','${station}')`)).rejects.toThrow('permission denied');
    await db.exec('RESET ROLE; SET ROLE service_role;');
    await db.query('SELECT test_set_subscription($1,$2,$3)', [tenant, 'starter', 'ACTIVE']);
    await db.exec(`INSERT INTO operator_assignments(tenant_id,profile_id,event_id,station_id) VALUES('${tenant}',(SELECT id FROM profiles WHERE user_id='${user}'),'${event}','${station}')`);
    await asUser();
    expect((await db.query('SELECT tenant_id,active FROM operator_assignments')).rows).toEqual([{ tenant_id: tenant, active: true }]);
    await expect(db.exec(`INSERT INTO operator_assignments(tenant_id,profile_id,event_id,station_id) VALUES('${otherTenant}',(SELECT id FROM profiles WHERE user_id='${user}'),'${event}','${station}')`)).rejects.toThrow();
  });

  it('keeps the test mutation helper unavailable outside dev/staging and to authenticated', async () => {
    await expect(db.query('SELECT test_set_subscription($1,$2,$3)', [tenant, 'starter', 'ACTIVE'])).rejects.toThrow('permission denied');
    await db.exec("RESET ROLE; SET app.environment='production'; SET ROLE service_role;");
    await expect(db.query('SELECT test_set_subscription($1,$2,$3)', [tenant, 'starter', 'ACTIVE'])).rejects.toThrow('restricted');
  });

  it('requires an active subscription for guarded operational mutations', async () => {
    await db.exec("RESET ROLE; SET app.environment='dev'; SET ROLE service_role;");
    await db.query('SELECT test_set_subscription($1,$2,$3)', [tenant, 'starter', 'ACTIVE']);
    await db.exec(`INSERT INTO operator_assignments(tenant_id,profile_id,event_id,station_id) VALUES('${tenant}',(SELECT id FROM profiles WHERE user_id='${user}'),'${event}','${station}')`);
    await asUser();
    const created = await db.query<{ result: { id: string } }>(
      `SELECT operational_mutation('create','sessions',NULL,$1::jsonb) result`,
      [JSON.stringify({ event_id: event, station_id: station, session_code: 'ENTITLED' })],
    );
    expect(created.rows[0].result.id).toBeTruthy();
    await db.exec("RESET ROLE; SET app.environment='dev'; SET ROLE service_role;");
    await db.query('SELECT test_set_subscription($1,$2,$3,$4::timestamptz)', [tenant, 'starter', 'EXPIRED', '2000-01-01T00:00:00Z']);
    await asUser();
    await expect(db.query(
      `SELECT operational_mutation('create','sessions',NULL,$1::jsonb)`,
      [JSON.stringify({ event_id: event, station_id: station, session_code: 'BLOCKED' })],
    )).rejects.toThrow('Verified active subscription required');
  });
});
