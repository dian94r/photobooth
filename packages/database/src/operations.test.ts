import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const tenant = '11111111-1111-4111-8111-111111111111';
const otherTenant = '22222222-2222-4222-8222-222222222222';
const actor = '33333333-3333-4333-8333-333333333333';
const event = '44444444-4444-4444-8444-444444444444';
const station = '55555555-5555-4555-8555-555555555555';
const printer = '66666666-6666-4666-8666-666666666666';
const session = '77777777-7777-4777-8777-777777777777';
const db = new PGlite();

async function rpc(entity: string, operation: string, id: string | null, payload: Record<string, unknown> = {}) {
  const result = await db.query<{ result: Record<string, unknown> }>(
    'SELECT operational_mutation($1,$2,$3::uuid,$4::jsonb) AS result',
    [operation, entity, id, JSON.stringify(payload)],
  );
  return result.rows[0].result;
}

async function count(table: 'audit_logs' | 'print_jobs' | 'photos') {
  const result = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${table}`);
  return result.rows[0].count;
}

async function transition(from: string, to: string) {
  return rpc('sessions', 'update', session, { status: to, expected_status: from });
}

async function upload(assetType: 'ORIGINAL' | 'FINAL', slot: number) {
  return rpc('photos', 'create', session, {
    asset_type: assetType, slot_index: slot,
    storage_path: `${tenant}/${session}/88888888-8888-4888-8888-888888888888.jpg`,
    file_name: `${assetType}-${slot}.jpg`, file_size_bytes: 200,
    mime_type: 'image/jpeg', width: 1200, height: 1800,
  });
}

async function confirmedPhoto() {
  await transition('CREATED', 'READY');
  await transition('READY', 'SHOOTING');
  for (let slot = 0; slot < 3; slot++) await upload('ORIGINAL', slot);
  await transition('SHOOTING', 'PREVIEW');
  const photo = await upload('FINAL', 0);
  await transition('PREVIEW', 'CONFIRMED');
  return photo.id;
}

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION trigger_set_timestamp() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN NEW.updated_at=NOW(); RETURN NEW; END $$;
    GRANT USAGE ON SCHEMA public,auth TO authenticated,anon,service_role;
    GRANT USAGE ON SCHEMA storage TO authenticated,anon;
    GRANT SELECT,INSERT,DELETE ON storage.objects TO authenticated;
  `);
  const names = ['002_tenants','003_users','004_events','005_stations','006_devices','007_templates','008_sessions','009_photos','010_public_tokens','011_print_jobs','012_sync_jobs','013_audit_logs','014_rls','015_add_user_role','016_operational_mutations','017_operational_storage'];
  for (const name of names) {
    const sql = await readFile(resolve(__dirname, '../../../supabase/migrations', `${name}.sql`), 'utf8');
    try { await db.exec(sql); }
    catch (error) {
      const position = Number((error as { position?: string }).position);
      console.error(`Migration ${name} failed near ${sql.slice(position - 120, position + 120)}`);
      throw error;
    }
  }
  await db.exec('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated');
  await db.exec('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role; GRANT SELECT ON public_tokens,photos TO anon');
}, 30000);

beforeEach(async () => {
  await db.exec(`RESET ROLE; TRUNCATE tenants CASCADE; TRUNCATE storage.objects;
    INSERT INTO tenants(id,name,slug) VALUES('${tenant}','Tenant One','one'),('${otherTenant}','Tenant Two','two');
    INSERT INTO profiles(tenant_id,user_id,email,full_name,role) VALUES('${tenant}','${actor}','ops@example.com','Operator','TENANT_ADMIN');
    INSERT INTO events(id,tenant_id,name,code,start_date,end_date) VALUES('${event}','${tenant}','Event','EVENT',NOW(),NOW()+interval '1 day');
    INSERT INTO devices(id,tenant_id,name,device_type) VALUES('${printer}','${tenant}','Printer','PRINTER');
    INSERT INTO stations(id,tenant_id,event_id,name,printer_id) VALUES('${station}','${tenant}','${event}','Booth','${printer}');
    INSERT INTO sessions(id,tenant_id,event_id,station_id,session_code,status) VALUES('${session}','${tenant}','${event}','${station}','SESSION','CREATED');
    SET request.jwt.claim.sub='${actor}'; SET ROLE authenticated;
  `);
});

afterAll(async () => { await db.close(); });

describe('operational mutation RPC with actual Postgres RLS', () => {
  it('creates a tenant-bound event and audit atomically, rejects date order and injected fields', async () => {
    const result = await rpc('events','create',null,{ name:'Another Event',code:'SECOND',start_date:'2026-10-13T00:00:00Z',end_date:'2026-10-14T00:00:00Z' });
    expect(result.tenant_id).toBe(tenant);
    expect(await count('audit_logs')).toBe(1);
    await expect(rpc('events','update',String(result.id),{ end_date:'2026-10-12T00:00:00Z' })).rejects.toThrow('End date');
    await expect(rpc('events','update',String(result.id),{ tenant_id:otherTenant })).rejects.toThrow('Unsupported fields');
    expect(await count('audit_logs')).toBe(1);
  });

  it('rejects operator configuration writes and cross-tenant references', async () => {
    await db.exec(`RESET ROLE; UPDATE profiles SET role='OPERATOR'; SET ROLE authenticated;`);
    await expect(rpc('events','update',event,{name:'Unauthorized'})).rejects.toThrow('Administrator');
    await db.exec(`RESET ROLE; UPDATE profiles SET role='TENANT_ADMIN'; INSERT INTO events(id,tenant_id,name,code,start_date,end_date) VALUES('99999999-9999-4999-8999-999999999999','${otherTenant}','Other','OTHER',NOW(),NOW()+interval '1 day'); SET ROLE authenticated;`);
    await expect(rpc('stations','create',null,{name:'Wrong tenant',event_id:'99999999-9999-4999-8999-999999999999'})).rejects.toThrow('Event not found');
    expect(await count('audit_logs')).toBe(0);
  });

  it('requires complete capture slots and FINAL evidence, and protects hardware states', async () => {
    await transition('CREATED','READY');
    await expect(transition('CREATED','SHOOTING')).rejects.toThrow('Session changed');
    await transition('READY','SHOOTING');
    await upload('ORIGINAL',0);
    await expect(transition('SHOOTING','PREVIEW')).rejects.toThrow('all captured');
    await upload('ORIGINAL',1); await upload('ORIGINAL',2);
    await transition('SHOOTING','PREVIEW');
    await expect(transition('PREVIEW','CONFIRMED')).rejects.toThrow('FINAL');
    await upload('FINAL',0); await transition('PREVIEW','CONFIRMED');
    await expect(transition('CONFIRMED','PRINTED')).rejects.toThrow('hardware evidence');
    const finals = await db.query<{ is_confirmed: boolean }>("SELECT is_confirmed FROM photos WHERE asset_type='FINAL'");
    expect(finals.rows[0].is_confirmed).toBe(true);
  });

  it('makes duplicate photo registrations idempotent without double-counting or double-auditing', async () => {
    await transition('CREATED','READY'); await transition('READY','SHOOTING');
    const first = await upload('ORIGINAL',0);
    const auditCount = await count('audit_logs');
    const repeated = await upload('ORIGINAL',0);
    expect(repeated.id).toBe(first.id);
    expect(await count('photos')).toBe(1);
    expect(await count('audit_logs')).toBe(auditCount);
    const result = await db.query<{ completed_photos: number }>('SELECT completed_photos FROM sessions');
    expect(result.rows[0].completed_photos).toBe(1);
  });

  it('deduplicates reprints and rejects key reuse with changed payload', async () => {
    const photoId = await confirmedPhoto();
    const body = { session_id:session,station_id:station,printer_id:printer,photo_id:photoId,copies:1,reason:'Customer copy',idempotency_key:'client-stable-key',image_url:'https://example.supabase.co/storage/v1/object/sign/photobooth-final/image.jpg?token=test' };
    const first = await rpc('print_jobs','reprint',null,body);
    const auditCount = await count('audit_logs');
    const duplicate = await rpc('print_jobs','reprint',null,{...body,image_url:'https://example.supabase.co/refreshed-signature'});
    expect(duplicate.id).toBe(first.id); expect(first.photo_id).toBe(photoId);
    expect(await count('print_jobs')).toBe(1); expect(await count('audit_logs')).toBe(auditCount);
    await expect(rpc('print_jobs','reprint',null,{...body,copies:2})).rejects.toThrow('different request');
  });

  it('rolls back job creation if audit insertion fails', async () => {
    const photoId = await confirmedPhoto();
    await db.exec("RESET ROLE; ALTER TABLE audit_logs ADD CONSTRAINT reject_reprint_test CHECK(action <> 'REPRINT'); SET ROLE authenticated;");
    try {
      await expect(rpc('print_jobs','reprint',null,{session_id:session,station_id:station,printer_id:printer,photo_id:photoId,copies:1,reason:'Customer copy',idempotency_key:'audit-rollback-key',image_url:'https://example.com/actual-final.jpg'})).rejects.toThrow('reject_reprint_test');
      expect(await count('print_jobs')).toBe(0);
    } finally { await db.exec('RESET ROLE; ALTER TABLE audit_logs DROP CONSTRAINT reject_reprint_test; SET ROLE authenticated;'); }
  });

  it('fails closed for retry/cancel without Local Agent acknowledgement', async () => {
    const photoId = await confirmedPhoto();
    const job = await rpc('print_jobs','create',null,{session_id:session,station_id:station,printer_id:printer,photo_id:photoId,copies:1,idempotency_key:'print-safe-control',image_url:'https://example.com/actual-final.jpg'});
    await expect(rpc('print_jobs','cancel',String(job.id))).rejects.toThrow('terminal FAILED');
    await db.exec("RESET ROLE; UPDATE print_jobs SET status='FAILED'; SET ROLE authenticated;");
    const auditCount = await count('audit_logs');
    await expect(rpc('print_jobs','retry',String(job.id))).rejects.toThrow('Local Agent');
    await expect(rpc('print_jobs','cancel',String(job.id))).rejects.toThrow('Local Agent');
    expect(await count('audit_logs')).toBe(auditCount);
    const result = await db.query<{ status: string }>('SELECT status FROM print_jobs');
    expect(result.rows[0].status).toBe('FAILED');
  });

  it('enforces private storage upload lifecycle and tenant paths', async () => {
    const path = `${tenant}/${session}/88888888-8888-4888-8888-888888888888.jpg`;
    await expect(db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('photobooth-originals',$1)",[path])).rejects.toThrow('row-level security');
    await transition('CREATED','READY'); await transition('READY','SHOOTING');
    await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('photobooth-originals',$1)",[path]);
    await expect(db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('photobooth-originals',$1)",[`${otherTenant}/${session}/capture.jpg`])).rejects.toThrow('row-level security');
    await upload('ORIGINAL',0);
    await db.query('DELETE FROM storage.objects WHERE name=$1',[path]);
    const result = await db.query<{ count: number }>('SELECT count(*)::int AS count FROM storage.objects');
    expect(result.rows[0].count).toBe(1);
  });

  it('permits first printer assignment for captured sessions but forbids active hardware replacement', async () => {
    await db.exec(`RESET ROLE; UPDATE stations SET printer_id=NULL; SET ROLE authenticated;`);
    await confirmedPhoto();
    const result = await rpc('stations','update',station,{printer_id:printer});
    expect(result.printer_id).toBe(printer);
    await expect(rpc('stations','update',station,{printer_id:null})).rejects.toThrow('active sessions');
    await db.exec(`RESET ROLE; INSERT INTO devices(id,tenant_id,name,device_type) VALUES('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','${tenant}','Another printer','PRINTER'); SET ROLE authenticated;`);
    await expect(rpc('stations','update',station,{printer_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'})).rejects.toThrow('active sessions');
  });

  it('prevents anonymous token/photo enumeration and staff calls to the gallery counter RPC', async () => {
    await confirmedPhoto();
    await db.exec(`RESET ROLE; INSERT INTO public_tokens(tenant_id,session_id,token,expires_at) VALUES('${tenant}','${session}','valid-capability-token',NOW()+interval '1 day'); SET request.jwt.claim.sub=''; SET ROLE anon;`);
    expect((await db.query('SELECT * FROM public_tokens')).rows).toHaveLength(0);
    expect((await db.query('SELECT * FROM photos')).rows).toHaveLength(0);
    await db.exec(`RESET ROLE; SET request.jwt.claim.sub='${actor}'; SET ROLE authenticated;`);
    await expect(db.query("SELECT public_gallery_access('valid-capability-token',NULL)")).rejects.toThrow('permission denied');
  });

  it('atomically counts gallery views and rejects expired or revoked capabilities', async () => {
    await db.exec(`RESET ROLE; INSERT INTO public_tokens(tenant_id,session_id,token,expires_at) VALUES('${tenant}','${session}','valid-capability-token',NOW()+interval '1 day'),('${tenant}','${session}','expired-capability-token',NOW()-interval '1 day'); SET ROLE service_role;`);
    await expect(db.query("SELECT public_gallery_access('wrong-capability-token',NULL)")).rejects.toThrow('Gallery not found');
    await expect(db.query("SELECT public_gallery_access('expired-capability-token',NULL)")).rejects.toThrow('expired');
    await Promise.all([db.query("SELECT public_gallery_access('valid-capability-token',NULL)"),db.query("SELECT public_gallery_access('valid-capability-token',NULL)")]);
    const counts = await db.query<{ access_count: number }>("SELECT access_count FROM public_tokens WHERE token='valid-capability-token'");
    expect(counts.rows[0].access_count).toBe(2);
    await db.exec("UPDATE public_tokens SET is_revoked=true WHERE token='valid-capability-token';");
    await expect(db.query("SELECT public_gallery_access('valid-capability-token',NULL)")).rejects.toThrow('expired');
  });

  it('binds private downloads to the capability session and audits accepted downloads', async () => {
    const photoId = await confirmedPhoto();
    const unrelated = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    await db.exec(`RESET ROLE; INSERT INTO public_tokens(tenant_id,session_id,token,expires_at) VALUES('${tenant}','${session}','valid-capability-token',NOW()+interval '1 day');
      INSERT INTO sessions(id,tenant_id,event_id,station_id,session_code) VALUES('${unrelated}','${tenant}','${event}','${station}','UNRELATED');
      INSERT INTO photos(id,tenant_id,session_id,asset_type,storage_path,file_name,width,height,is_confirmed) VALUES('${unrelated}','${tenant}','${unrelated}','FINAL','unrelated.jpg','unrelated.jpg',1200,1800,true); SET ROLE service_role;`);
    await expect(db.query('SELECT public_gallery_access($1,$2::uuid)',['valid-capability-token',unrelated])).rejects.toThrow('Photo not found');
    await db.query('SELECT public_gallery_access($1,$2::uuid)',['valid-capability-token',photoId]);
    const audit = await db.query<{ entity_id: string }>("SELECT entity_id FROM audit_logs WHERE action='GALLERY_DOWNLOAD'");
    expect(audit.rows).toEqual([{ entity_id: photoId }]);
  });
});
