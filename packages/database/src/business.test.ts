import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const db = new PGlite();
const tenant='11111111-1111-4111-8111-111111111111', other='22222222-2222-4222-8222-222222222222';
const admin='33333333-3333-4333-8333-333333333333', operator='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', guest='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const event='44444444-4444-4444-8444-444444444444', station='55555555-5555-4555-8555-555555555555', session='77777777-7777-4777-8777-777777777777';
async function rpc(entity:string,operation:string,id:string|null=null,payload:Record<string,unknown>={}) {
  const r=await db.query<{result:Record<string,unknown>}>('SELECT business_mutation($1,$2,$3::uuid,$4::jsonb) result',[entity,operation,id,JSON.stringify(payload)]); return r.rows[0].result;
}
async function asUser(user:string) { await db.exec(`RESET ROLE; SET request.jwt.claim.sub='${user}'; SET ROLE authenticated;`); }
async function fixtures() {
  const pkg=await rpc('packages','create',null,{name:'Standard',price_minor:15000});
  const customer=await rpc('customers','create',null,{name:'Customer',email:'customer@example.com'});
  return {pkg,customer,payload:{customer_id:customer.id,package_id:pkg.id,quantity:2,idempotency_key:'business-order-001'}};
}
beforeAll(async()=>{
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text); ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION trigger_set_timestamp() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END $$;
    GRANT USAGE ON SCHEMA public,auth,storage TO authenticated,anon,service_role; GRANT SELECT,INSERT,DELETE ON storage.objects TO authenticated;`);
  const migrations=['002_tenants','003_users','004_events','005_stations','006_devices','007_templates','008_sessions','009_photos','010_public_tokens','011_print_jobs','012_sync_jobs','013_audit_logs','014_rls','015_add_user_role','016_operational_mutations','017_operational_storage'];
  for(const name of migrations) await db.exec(await readFile(resolve(__dirname,'../../../supabase/migrations',`${name}.sql`),'utf8'));
  await db.exec('GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO authenticated,service_role');
  await db.exec(await readFile(resolve(__dirname,'../../../supabase/migrations/018_business_layer.sql'),'utf8'));
},30000);
beforeEach(async()=>{
  await db.exec(`RESET ROLE; TRUNCATE tenants CASCADE;
    INSERT INTO tenants(id,name,slug) VALUES('${tenant}','Tenant','tenant'),('${other}','Other','other');
    INSERT INTO profiles(tenant_id,user_id,email,full_name,role) VALUES('${tenant}','${admin}','admin@example.com','Admin','TENANT_ADMIN'),('${tenant}','${operator}','op@example.com','Operator','OPERATOR'),('${tenant}','${guest}','guest@example.com','Guest','USER');
    INSERT INTO events(id,tenant_id,name,code,start_date,end_date) VALUES('${event}','${tenant}','Event','EVENT',now(),now()+interval '1 day');
    INSERT INTO stations(id,tenant_id,event_id,name) VALUES('${station}','${tenant}','${event}','Booth');
    INSERT INTO sessions(id,tenant_id,event_id,station_id,session_code,status) VALUES('${session}','${tenant}','${event}','${station}','SESSION','CONFIRMED');
    INSERT INTO photos(tenant_id,session_id,asset_type,storage_path,file_name,width,height,is_confirmed) VALUES('${tenant}','${session}','FINAL','private/final.jpg','final.jpg',1200,1800,true);`);
  await asUser(admin);
});
afterAll(()=>db.close());
describe('business migration with actual RLS and grants',()=>{
  it('computes safe totals, snapshots price, deduplicates requests and rejects raced updates',async()=>{
    const {pkg,payload}=await fixtures(); const order=await rpc('orders','create',null,payload);
    expect(order.total_minor).toBe(30000); expect(await rpc('orders','create',null,payload)).toEqual(order);
    await expect(rpc('orders','create',null,{...payload,quantity:3})).rejects.toThrow('different request');
    await rpc('packages','update',String(pkg.id),{price_minor:25000});
    const changed=await rpc('orders','update',String(order.id),{expected_revision:1,status:'CONFIRMED',reason:'Customer approved'});
    expect(changed.unit_price_minor).toBe(15000); expect(changed.revision).toBe(2);
    await expect(rpc('orders','update',String(order.id),{expected_revision:1,status:'CANCELLED',reason:'Cancel request'})).rejects.toThrow('changed');
    await expect(rpc('orders','update',String(order.id),{expected_revision:2,total_minor:0})).rejects.toThrow('Unsupported fields');
    await expect(rpc('orders','update',String(order.id),{expected_revision:2,payment_status:'PAID'})).rejects.toThrow('Reason required');
  });
  it('rejects unsafe bigint totals and rolls back order plus audit',async()=>{
    const {pkg,payload}=await fixtures(); await rpc('packages','update',String(pkg.id),{price_minor:Number.MAX_SAFE_INTEGER});
    await expect(rpc('orders','create',null,payload)).rejects.toThrow();
    expect((await db.query('SELECT id FROM orders')).rows).toHaveLength(0);
    expect((await db.query("SELECT id FROM audit_logs WHERE action='ORDERS_CREATE'")).rows).toHaveLength(0);
  });
  it('rejects operator writes, guest access and direct bypasses including role escalation',async()=>{
    const {pkg}=await fixtures(); await asUser(operator);
    expect((await db.query('SELECT * FROM packages')).rows).toHaveLength(0);
    await expect(rpc('packages','update',String(pkg.id),{name:'Hacked'})).rejects.toThrow('Administrator');
    await expect(db.exec("INSERT INTO packages(tenant_id,name,price_minor) VALUES('11111111-1111-4111-8111-111111111111','Bypass',0)")).rejects.toThrow('permission denied');
    await expect(db.exec(`UPDATE profiles SET role='TENANT_ADMIN' WHERE user_id='${operator}'`)).rejects.toThrow('permission denied');
    await asUser(guest); await expect(rpc('galleries','issue',null,{session_id:session})).rejects.toThrow('Staff');
    await expect(db.exec(`UPDATE sessions SET customer_id=gen_random_uuid() WHERE id='${session}'`)).rejects.toThrow('audited');
  });
  it('isolates cross-tenant rows, references and gallery issuance',async()=>{
    const {payload}=await fixtures();
    await db.exec(`RESET ROLE; UPDATE profiles SET tenant_id='${other}' WHERE user_id='${admin}'; SET ROLE authenticated;`);
    expect((await db.query('SELECT id FROM customers')).rows).toHaveLength(0);
    await expect(rpc('orders','create',null,payload)).rejects.toThrow('not found');
    await expect(rpc('galleries','issue',null,{session_id:session})).rejects.toThrow('not found');
  });
  it('issues random opaque links idempotently, rotates all old tokens and validates expiry/evidence',async()=>{
    const first=await rpc('galleries','issue',null,{session_id:session});
    expect(first.token).toMatch(/^[a-f0-9]{64}$/); expect(first.url).toBe(`/gallery/${first.token}`);
    expect((await rpc('galleries','issue',null,{session_id:session})).id).toBe(first.id);
    await db.exec(`RESET ROLE; INSERT INTO public_tokens(tenant_id,session_id,token,expires_at) VALUES('${tenant}','${session}','legacy-extra-capability',now()+interval '1 day'); SET ROLE authenticated;`);
    const rotated=await rpc('galleries','regenerate',session,{}); expect(rotated.token).not.toBe(first.token);
    expect((await db.query('SELECT id FROM public_tokens WHERE NOT is_revoked')).rows).toHaveLength(1);
    await expect(rpc('galleries','regenerate',session,{retention_days:8})).rejects.toThrow('retention');
    await expect(rpc('galleries','update',session,{expires_at:'2000-01-01T00:00:00Z'})).rejects.toThrow('Expiry');
    await expect(db.exec(`UPDATE public_tokens SET is_revoked=false WHERE id='${first.id}'`)).rejects.toThrow('permission denied');
    await expect(rpc('galleries','issue',null,{session_id:session,token:'chosen-token'})).rejects.toThrow('Unsupported fields');
    expect((await db.query<{payload:unknown}>("SELECT payload FROM audit_logs WHERE entity_type='GALLERIES'")).rows.some(r=>JSON.stringify(r.payload).includes(String(rotated.token)))).toBe(false);
    await rpc('galleries','revoke',session); expect((await db.query('SELECT id FROM public_tokens WHERE NOT is_revoked')).rows).toHaveLength(0);
    await db.exec(`RESET ROLE; UPDATE photos SET is_confirmed=false; SET ROLE authenticated;`);
    await expect(rpc('galleries','issue',null,{session_id:session})).rejects.toThrow('FINAL');
  });
  it('keeps notifications recipient-private and atomically marks read',async()=>{
    await fixtures(); const rows=await db.query<{id:string}>('SELECT id FROM notifications'); expect(rows.rows.length).toBeGreaterThan(0);
    await asUser(operator); expect((await db.query('SELECT * FROM notifications')).rows).toHaveLength(0);
    await expect(rpc('notifications','read',rows.rows[0].id)).rejects.toThrow('not found');
    await asUser(admin); await rpc('notifications','read',rows.rows[0].id); await rpc('notifications','read-all');
    expect((await db.query('SELECT id FROM notifications WHERE read_at IS NULL')).rows).toHaveLength(0);
    await expect(db.exec('DELETE FROM audit_logs')).rejects.toThrow('permission denied');
  });
  it('rolls back mutations and notifications if audit fails',async()=>{
    await db.exec(`RESET ROLE; CREATE FUNCTION reject_business_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Audit unavailable'; END $$; CREATE TRIGGER reject_business_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_business_audit(); SET ROLE authenticated;`);
    try {
      await expect(rpc('customers','create',null,{name:'No commit'})).rejects.toThrow('Audit unavailable');
      expect((await db.query('SELECT id FROM customers')).rows).toHaveLength(0); expect((await db.query('SELECT id FROM notifications')).rows).toHaveLength(0);
    } finally { await db.exec('RESET ROLE; DROP TRIGGER reject_business_audit ON audit_logs; DROP FUNCTION reject_business_audit(); SET ROLE authenticated;'); }
  });
  it('links sessions to tenant orders with event/customer/allowance checks',async()=>{
    const {payload}=await fixtures(); const order=await rpc('orders','create',null,payload);
    await expect(rpc('sessions','link',session,{order_id:order.id})).rejects.toThrow('unavailable');
    await rpc('orders','update',String(order.id),{expected_revision:1,status:'CONFIRMED',reason:'Approved booking'});
    const linked=await rpc('sessions','link',session,{order_id:order.id}); expect(linked.customer_id).toBe(payload.customer_id); expect(linked.order_id).toBe(order.id);
    await expect(rpc('sessions','link',session,{order_id:order.id,customer_id:other})).rejects.toThrow('mismatch');
    await expect(rpc('sessions','link',session,{customer_id:null})).rejects.toThrow('Unlink');
  });
  it('aggregates real records and suppresses operator financial/customer data',async()=>{
    const {payload}=await fixtures(); const order=await rpc('orders','create',null,payload);
    await rpc('orders','update',String(order.id),{expected_revision:1,payment_status:'PAID',reason:'Verified cash receipt'});
    const query="SELECT business_analytics(now()-interval '1 day',now()+interval '1 day',NULL) result";
    const result=(await db.query<{result:{metrics:{sessions:number;orders:number};revenue_by_currency:unknown[];financial_access:boolean}}>(query)).rows[0].result;
    expect(result.metrics.sessions).toBe(1); expect(result.metrics.orders).toBe(1); expect(result.revenue_by_currency).toEqual([{currency:'IDR',total_minor:'30000'}]);
    await asUser(operator); const op=(await db.query<{result:typeof result}>(query)).rows[0].result; expect(op.metrics.orders).toBe(0); expect(op.revenue_by_currency).toEqual([]); expect(op.financial_access).toBe(false);
    await asUser(guest); await expect(db.query(query)).rejects.toThrow('Staff');
  });
  it('preserves operational invoker mutations after profile and audit hardening',async()=>{
    await asUser(operator);
    const r=await db.query<{result:{customer_name:string}}>("SELECT operational_mutation('update','sessions',$1,'{\"customer_name\":\"Actual guest\"}'::jsonb) result",[session]); expect(r.rows[0].result.customer_name).toBe('Actual guest');
    await db.exec(`RESET ROLE; UPDATE sessions SET status='SHOOTING'; SET ROLE authenticated;`);
    const payload={slot_index:0,asset_type:'ORIGINAL',storage_path:`${tenant}/${session}/88888888-8888-4888-8888-888888888888.jpg`,file_name:'original.jpg',file_size_bytes:200,mime_type:'image/jpeg',width:1200,height:1800};
    await db.query("SELECT operational_mutation('create','photos',$1,$2::jsonb)",[session,JSON.stringify(payload)]);
    expect((await db.query<{completed_photos:number}>('SELECT completed_photos FROM sessions')).rows[0].completed_photos).toBe(1);
  });
  it('preserves operator reprint request idempotency and atomic audit evidence',async()=>{
    const printer='66666666-6666-4666-8666-666666666666';
    await db.exec(`RESET ROLE; INSERT INTO devices(id,tenant_id,name,device_type) VALUES('${printer}','${tenant}','Printer','PRINTER'); UPDATE stations SET printer_id='${printer}'; SET ROLE authenticated;`);
    const photo=(await db.query<{id:string}>("SELECT id FROM photos WHERE asset_type='FINAL'")).rows[0].id;
    await asUser(operator);
    const payload={session_id:session,station_id:station,printer_id:printer,photo_id:photo,copies:1,reason:'Guest requested additional print',idempotency_key:'reprint-business-check',image_url:'https://example.com/signed-asset'};
    const query="SELECT operational_mutation('reprint','print_jobs',NULL,$1::jsonb) result";
    const first=(await db.query<{result:{id:string}}>(query,[JSON.stringify(payload)])).rows[0].result;
    const again=(await db.query<{result:{id:string}}>(query,[JSON.stringify(payload)])).rows[0].result;
    expect(again.id).toBe(first.id); expect((await db.query('SELECT id FROM print_jobs')).rows).toHaveLength(1);
  });
  it('records token-free real dated gallery views/downloads and denies revoked capabilities',async()=>{
    const link=await rpc('galleries','issue',null,{session_id:session});
    const photo=(await db.query<{id:string}>("SELECT id FROM photos WHERE asset_type='FINAL'")).rows[0].id;
    await db.exec('RESET ROLE; SET ROLE service_role;');
    await db.query('SELECT public_gallery_access($1,NULL)',[link.token]);
    await db.query('SELECT public_gallery_access($1,$2::uuid)',[link.token,photo]);
    await asUser(admin);
    const stats=(await db.query<{result:{metrics:{gallery_views:number;gallery_downloads:number};gallery_views_available:boolean;gallery_views_since:string}}>("SELECT business_analytics(now()-interval '1 day',now()+interval '1 day',$1::uuid) result",[event])).rows[0].result;
    expect(stats.metrics.gallery_views).toBe(1); expect(stats.metrics.gallery_downloads).toBe(1); expect(stats.gallery_views_available).toBe(true); expect(stats.gallery_views_since).toBeTruthy();
    expect(JSON.stringify((await db.query("SELECT payload FROM audit_logs WHERE action IN ('GALLERY_VIEW','GALLERY_DOWNLOAD')")).rows)).not.toContain(String(link.token));
    await rpc('galleries','revoke',session);
    await db.exec('RESET ROLE; SET ROLE service_role;'); await expect(db.query('SELECT public_gallery_access($1,NULL)',[link.token])).rejects.toThrow('expired');
    await asUser(guest); expect((await db.query('SELECT * FROM public_tokens')).rows).toHaveLength(0); expect((await db.query('SELECT * FROM business_galleries')).rows).toHaveLength(0);
  });
});
