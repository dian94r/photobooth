import { NextResponse } from 'next/server';
import { z, createPackageSchema, updatePackageSchema, createCustomerSchema, updateCustomerSchema, createOrderSchema, updateOrderSchema, issueGallerySchema, updateGallerySchema, linkSessionBusinessSchema } from '@photobooth/validation';
import type { Json } from '@photobooth/database';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ApiError, apiError, checkDb, requireActiveOperations, requireOperations, requirePermission, requireResourceAssignment, requireTenantFeature, uuid } from './operations';

type Entity = 'packages' | 'customers' | 'orders' | 'galleries' | 'notifications' | 'audit-logs';
type ReadTable = 'packages' | 'customers' | 'orders' | 'business_customers' | 'business_orders' | 'business_galleries' | 'notifications' | 'audit_logs';
type ReadDatabase = { public: { Tables: { [K in ReadTable]: { Row: Record<string, Json>; Insert: never; Update: never; Relationships: [] } }; Views: Record<never, never>; Functions: Record<never, never> } };
const adminEntities = ['packages', 'customers', 'orders', 'audit-logs'];
async function context(entity: string) {
  const ctx = await requireOperations();
  if (adminEntities.includes(entity) && ctx.role === 'OPERATOR') throw new ApiError('Administrator access required', 403);
  return ctx;
}
const filtersSchema = z.object({ page: z.coerce.number().int().min(1).max(100000).default(1), page_size: z.coerce.number().int().min(1).max(200).optional(), limit: z.coerce.number().int().min(1).max(200).optional(), search: z.string().trim().max(150).optional(), status: z.string().max(30).optional(), payment_status: z.enum(['UNPAID','PAID','REFUNDED']).optional(), is_active: z.enum(['true','false']).optional(), event_id: uuid.optional(), customer_id: uuid.optional(), package_id: uuid.optional(), action: z.string().max(100).optional(), entity_type: z.string().max(100).optional(), from: z.string().datetime().optional(), to: z.string().datetime().optional(), unread: z.enum(['true','false']).optional() }).strict();
const orderColumns = 'id,tenant_id,customer_id,package_id,event_id,quantity,status,payment_status,package_snapshot,unit_price_minor,total_minor,currency,paid_at,notes,idempotency_key,revision,created_at,updated_at' as const;
const customerColumns = 'id,tenant_id,name,email,phone,notes,is_active,created_at,updated_at';
function redactAudit(value: Json): Json {
  if (Array.isArray(value)) return value.map(redactAudit);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([key]) => !/token|secret|password|authorization|image_url|signed_url|storage_path|idempotency_key|request_payload|^url$/i.test(key)).map(([key,item]) => [key, item === undefined ? null : redactAudit(item)]));
  if (typeof value === 'string' && /\/gallery\/|[?&](token|signature)=/i.test(value)) return '[redacted]';
  return value;
}

export async function businessList(req: Request, entity: Entity) {
  try {
    const authContext = await context(entity);
    const { supabase, tenantId, user } = authContext;
    const f = filtersSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
    const size = f.page_size ?? f.limit ?? 25;
    const start = (f.page - 1) * size;
    const table = entity === 'galleries' ? 'business_galleries' : entity === 'customers' ? 'business_customers' : entity === 'orders' ? 'business_orders' : entity === 'audit-logs' ? 'audit_logs' : entity;
    // A read-only structural schema unifies the whitelisted table/view builders.
    const reader = supabase as unknown as SupabaseClient<ReadDatabase>;
    let query = reader.from(table).select(entity === 'orders' ? `${orderColumns},customers,packages` : entity === 'customers' ? customerColumns : '*', { count: 'exact' }).eq('tenant_id', tenantId);
    if (entity === 'notifications') query = query.eq('recipient_user_id', user.id);
    if (f.search) {
      const pattern = `%${f.search.replace(/[\\%_]/g, '\\$&')}%`;
      if (entity === 'packages') query = query.ilike('name', pattern);
      else if (entity === 'customers' || entity === 'orders') query = query.ilike('search_text', pattern);
      else if (entity === 'galleries') query = query.ilike('session_code', pattern);
      else if (entity === 'audit-logs') query = query.ilike('action', pattern);
      else throw new ApiError('Search is not supported for this resource', 400);
    }
    if (f.is_active && ['packages','customers'].includes(entity)) query = query.eq('is_active', f.is_active === 'true');
    if (f.status && ['orders','galleries'].includes(entity)) query = query.eq('status', f.status);
    if (f.payment_status && entity === 'orders') query = query.eq('payment_status', f.payment_status);
    if (f.event_id && ['orders','galleries'].includes(entity)) query = query.eq('event_id', f.event_id);
    if (f.customer_id && entity === 'orders') query = query.eq('customer_id', f.customer_id);
    if (f.package_id && entity === 'orders') query = query.eq('package_id', f.package_id);
    if (f.action && entity === 'audit-logs') query = query.eq('action', f.action);
    if (f.entity_type && entity === 'audit-logs') query = query.eq('entity_type', f.entity_type);
    if (f.from) query = query.gte('created_at', f.from);
    if (f.to) query = query.lt('created_at', f.to);
    if (f.unread && entity === 'notifications') query = f.unread === 'true' ? query.is('read_at', null) : query.not('read_at', 'is', null);
    const result = await query.order('created_at', { ascending: false }).order('id', { ascending: false }).range(start, start + size - 1).returns<Record<string, Json>[]>();
    checkDb(result.error);
    let unreadCount: number | undefined;
    if (entity === 'notifications') {
      const unread = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('recipient_user_id', user.id).is('read_at', null);
      checkDb(unread.error); unreadCount = unread.count ?? 0;
    }
    let scopedRows = result.data ?? [];
    if (entity === 'galleries' && user && authContext.role === 'OPERATOR') {
      const assignments = await (supabase as any).from('operator_assignments').select('event_id,station_id').eq('tenant_id', tenantId).eq('profile_id', authContext.entitlements.profileId).eq('active', true);
      checkDb(assignments.error);
      const allowed = new Set((assignments.data ?? []).map((row: { event_id: string; station_id: string }) => `${row.event_id}:${row.station_id}`));
      scopedRows = scopedRows.filter(row => allowed.has(`${row.event_id}:${row.station_id}`));
    }
    const rows = entity === 'audit-logs' ? scopedRows.map(row => ({ ...row, payload: redactAudit(row.payload ?? null) })) : scopedRows;
    return NextResponse.json({ [entity === 'audit-logs' ? 'audit_logs' : entity]: rows, total: result.count ?? 0, page: f.page, page_size: size, limit: size, ...(unreadCount === undefined ? {} : { unread_count: unreadCount }) });
  } catch (error) { return apiError(error); }
}

export async function businessDetail(entity: 'packages' | 'customers' | 'orders' | 'galleries', idInput: string) {
  try {
    const authContext = await context(entity);
    const { supabase, tenantId } = authContext; const id = uuid.parse(idInput);
    const table = entity === 'galleries' ? 'business_galleries' : entity === 'orders' ? 'business_orders' : entity;
    const reader = supabase as unknown as SupabaseClient<ReadDatabase>;
    const row = await reader.from(table).select(entity === 'orders' ? `${orderColumns},customers,packages` : '*').eq('tenant_id', tenantId).eq('id', id).maybeSingle(); checkDb(row.error);
    if (!row.data) throw new ApiError('Record not found', 404);
    const response: Record<string, unknown> = { [entity === 'galleries' ? 'gallery' : entity.slice(0,-1)]: row.data };
    if (entity !== 'galleries') {
      if (entity !== 'orders') {
        const orders = await supabase.from('orders').select(orderColumns).eq('tenant_id', tenantId).eq(entity === 'customers' ? 'customer_id' : 'package_id', id).order('created_at', { ascending: false }).limit(100); checkDb(orders.error); response.orders = orders.data; response.related_limit = 100;
      }
      if (entity !== 'packages') {
        const sessions = await supabase.from('sessions').select('id,session_code,status,event_id,station_id,created_at,customer_id,order_id').eq('tenant_id', tenantId).eq(entity === 'customers' ? 'customer_id' : 'order_id', id).order('created_at', { ascending: false }).limit(100); checkDb(sessions.error); response.sessions = sessions.data; response.related_limit = 100;
      }
    } else {
      if (authContext.role === 'OPERATOR') {
        const scope = await supabase.from('sessions').select('event_id,station_id').eq('tenant_id', tenantId).eq('id', id).maybeSingle();
        checkDb(scope.error);
        if (!scope.data) throw new ApiError('Record not found', 404);
        await requireResourceAssignment(authContext, scope.data.event_id, scope.data.station_id);
      }
      const photos = await supabase.from('photos').select('*').eq('tenant_id', tenantId).eq('session_id', id).eq('asset_type','FINAL').eq('is_confirmed',true); checkDb(photos.error);
      response.photos = await Promise.all((photos.data ?? []).map(async photo => {
        const signed = await supabase.storage.from(process.env.NEXT_PUBLIC_STORAGE_FINAL_BUCKET || 'photobooth-final').createSignedUrl(photo.storage_path, 60); checkDb(signed.error);
        return { ...photo, signed_url: signed.data?.signedUrl ?? null };
      }));
      const tokens = await supabase.from('public_tokens').select('*').eq('tenant_id',tenantId).eq('session_id',id).order('created_at',{ascending:false}).limit(100); checkDb(tokens.error); response.tokens=tokens.data;
    }
    return NextResponse.json(response);
  } catch (error) { return apiError(error); }
}

export async function businessWrite(req: Request, entity: string, operation: string, idInput: string | null = null) {
  try {
    const context = entity === 'galleries'
      ? operation === 'update'
        ? await requirePermission('galleries.write')
        : await requireTenantFeature('galleries', { write: true })
      : await requireActiveOperations();
    const { supabase } = context;
    if (adminEntities.includes(entity) && context.role === 'OPERATOR') throw new ApiError('Administrator access required', 403);
    const id = idInput ? uuid.parse(idInput) : null;
    const input: unknown = await req.json();
    const schema = entity === 'packages' ? operation === 'create' ? createPackageSchema : updatePackageSchema : entity === 'customers' ? operation === 'create' ? createCustomerSchema : updateCustomerSchema : entity === 'orders' ? operation === 'create' ? createOrderSchema : updateOrderSchema : entity === 'sessions' ? linkSessionBusinessSchema : entity === 'galleries' ? operation === 'issue' ? issueGallerySchema : operation === 'update' ? updateGallerySchema : z.object({retention_days:z.number().int().min(1).max(365).optional()}).strict() : z.object({}).strict();
    const payload = schema.parse(input) as Json;
    if (entity === 'galleries' && context.role === 'OPERATOR') {
      const sessionId = id ?? (payload as { session_id?: string }).session_id;
      if (!sessionId) throw new ApiError('Session is required', 400);
      const session = await supabase.from('sessions').select('event_id,station_id').eq('tenant_id', context.tenantId).eq('id', sessionId).single();
      checkDb(session.error);
      if (!session.data) throw new ApiError('Session not found', 404);
      await requireResourceAssignment(context, session.data.event_id, session.data.station_id);
    }
    const result = await supabase.rpc('business_mutation', { p_entity: entity, p_operation: operation, p_id: id, p_payload: payload }); checkDb(result.error);
    return NextResponse.json(result.data, { status: operation === 'create' ? 201 : 200 });
  } catch (error) { return apiError(error); }
}

export async function businessAnalytics(req: Request) {
  try {
    const { supabase } = await requireTenantFeature('analytics_advanced');
    const f = z.object({ from: z.string().optional(), to: z.string().optional(), event_id: uuid.optional() }).strict().parse(Object.fromEntries(new URL(req.url).searchParams));
    const from = f.from ?? new Date(Date.now()-30*86400000).toISOString();
    const to = f.to ?? new Date().toISOString();
    const date = z.string().refine(v => /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(v) && Number.isFinite(Date.parse(v)), 'Invalid date'); date.parse(from); date.parse(to);
    const result = await supabase.rpc('business_analytics', { p_from:new Date(from).toISOString(), p_to:new Date(to).toISOString(), p_event_id:f.event_id ?? null }); checkDb(result.error);
    return NextResponse.json(result.data);
  } catch (error) { return apiError(error); }
}
