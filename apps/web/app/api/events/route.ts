import { NextResponse } from 'next/server';
import { createEventSchema, z } from '@photobooth/validation';
import { apiError, checkDb, mutate, requireOperations } from '@/lib/backend/operations';

const eventQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  page_size: z.coerce.number().int().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().max(100).optional(),
  is_active: z.enum(['true', 'false']).optional(),
}).strict();

export async function GET(req: Request) {
  try {
    const { supabase, tenantId } = await requireOperations();
    const params = new URL(req.url).searchParams;
    // Existing dashboard callers use the unpaginated response; selectors opt in.
    if (params.size === 0) {
      const { data, error } = await supabase.from('events').select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false });
      checkDb(error);
      return NextResponse.json({ events: data });
    }
    const filters = eventQuerySchema.parse(Object.fromEntries(params));
    const pageSize = filters.page_size ?? filters.limit ?? 25;
    let query = supabase.from('events').select('*', { count: 'exact' }).eq('tenant_id', tenantId);
    if (filters.search) query = query.ilike('name', `%${filters.search.replace(/[\\%_]/g, '\\$&')}%`);
    if (filters.is_active) query = query.eq('is_active', filters.is_active === 'true');
    const { data, error, count } = await query.order('created_at', { ascending: false }).order('id').range((filters.page - 1) * pageSize, filters.page * pageSize - 1);
    checkDb(error);
    return NextResponse.json({ events: data ?? [], total: count ?? 0, page: filters.page, page_size: pageSize, limit: pageSize });
  } catch (error) { return apiError(error); }
}

export async function POST(req: Request) {
  try {
    await requireOperations();
    const body = createEventSchema.parse(await req.json());
    return NextResponse.json({ event: await mutate('create', 'events', null, body) }, { status: 201 });
  } catch (error) { return apiError(error); }
}
