import { NextResponse } from 'next/server';
import type {} from './supabase-types';
import { z } from '@photobooth/validation';
import { requireAuth } from '@/lib/supabase/server';
import { SYSTEM_DEFAULTS } from '@photobooth/shared';
import type { Json } from '@photobooth/database';
import { canFeature, isExpired, resolveEntitlements, type EntitlementContext } from './entitlements';

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function requireOperations() {
  const { supabase, user } = await requireAuth();
  let context: EntitlementContext;
  try {
    context = await resolveEntitlements(supabase, user);
  } catch {
    throw new ApiError('Operational access required', 403);
  }
  if (!['PLATFORM_OWNER', 'TENANT_ADMIN', 'OPERATOR'].includes(context.role)) {
    throw new ApiError('Operational access required', 403);
  }
  return { supabase, user, tenantId: context.tenantId, role: context.role, entitlements: context };
}

const rolePermissions: Record<string, string[]> = {
  PLATFORM_OWNER: ['events.write', 'stations.write', 'sessions.write', 'photos.write', 'print.write', 'reprint.write', 'galleries.write', 'analytics.advanced'],
  TENANT_ADMIN: ['events.write', 'stations.write', 'sessions.write', 'photos.write', 'print.write', 'reprint.write', 'galleries.write', 'analytics.advanced'],
  OPERATOR: ['sessions.write', 'photos.write', 'print.write', 'reprint.write', 'galleries.write'],
};

export async function requirePermission(permission: string) {
  const ctx = await requireOperations();
  if (!rolePermissions[ctx.role]?.includes(permission)) throw new ApiError('Permission required', 403);
  if (!ctx.entitlements.accountActive || isExpired(ctx.entitlements)) throw new ApiError('Subscription is expired', 403);
  return ctx;
}

export async function requireTenantFeature(feature: string, options: { write?: boolean } = {}) {
  const ctx = await requireOperations();
  if (!canFeature(ctx.entitlements, feature, options.write)) throw new ApiError('Feature is not available', 403);
  return ctx;
}

export async function requireActiveOperations() {
  const ctx = await requireOperations();
  if (!ctx.entitlements.accountActive || isExpired(ctx.entitlements)) throw new ApiError('Subscription is expired', 403);
  return ctx;
}

export async function requireResourceAssignment(ctx: Awaited<ReturnType<typeof requireOperations>>, eventId: string, stationId: string) {
  if (ctx.role !== 'OPERATOR') return ctx;
  const assignment = await (ctx.supabase as any).from('operator_assignments')
    .select('id').eq('tenant_id', ctx.tenantId).eq('profile_id', ctx.entitlements.profileId)
    .eq('event_id', eventId).eq('station_id', stationId).eq('active', true).maybeSingle();
  checkDb(assignment.error);
  if (!assignment.data) throw new ApiError('Resource assignment required', 403);
  return ctx;
}

export function apiError(error: unknown) {
  if (error instanceof z.ZodError) return NextResponse.json({ error: 'Invalid request', details: error.flatten() }, { status: 400 });
  if (error instanceof SyntaxError) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  const message = error instanceof Error ? error.message : 'Operation failed';
  const status = error instanceof ApiError ? error.status : message === 'Unauthorized' ? 401 : 500;
  return NextResponse.json({ error: status === 500 ? 'Operation failed' : message }, { status });
}

export function checkDb(error: { message: string; code?: string } | null) {
  if (!error) return;
  const status = error.code === 'P0002' ? 404 : ['P0001', '23505', '23503', '23514'].includes(error.code ?? '') ? 409 : error.code === '42501' ? 403 : 500;
  const safeMessage = status === 404 ? 'Record not found' : status === 403 ? 'Access denied' : status === 409 ? 'Request conflicts with the current state' : 'Database operation failed';
  throw new ApiError(safeMessage, status);
}

export const uuid = z.string().uuid();
export const listFilters = z.object({
  event_id: uuid.optional(), session_id: uuid.optional(), station_id: uuid.optional(),
  status: z.string().max(30).optional(), limit: z.coerce.number().int().min(1).max(200).default(100),
}).strict();

export function stationStatus<T extends { status: string; last_seen_at: string | null }>(station: T) {
  const age = station.last_seen_at ? Date.now() - Date.parse(station.last_seen_at) : NaN;
  return { ...station, reported_status: station.status, status: Number.isFinite(age) && age >= 0 && age <= SYSTEM_DEFAULTS.HEARTBEAT_TIMEOUT_MS ? station.status : 'OFFLINE' };
}

export async function mutate(operation: string, entity: string, id: string | null, payload: Json) {
  const permission = entity === 'events' ? 'events.write' : entity === 'stations' ? 'stations.write' : entity === 'sessions' ? 'sessions.write' : undefined;
  const { supabase } = permission ? await requirePermission(permission) : await requireOperations();
  const { data, error } = await supabase.rpc('operational_mutation', {
    p_operation: operation, p_entity: entity, p_id: id, p_payload: payload,
  });
  checkDb(error);
  return data;
}
