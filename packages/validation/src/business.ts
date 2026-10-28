import { z } from 'zod';

const id = z.string().uuid();
const text = z.string().trim().max(2000).nullable().optional();
const packageFields = z.object({
  name: z.string().trim().min(2).max(150), description: text,
  price_minor: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  currency: z.string().regex(/^[A-Z]{3}$/).default('IDR'),
  session_limit: z.number().int().min(1).max(10000).default(1),
  photos_per_session: z.number().int().min(1).max(10).default(3),
  print_copies: z.number().int().min(0).max(10).default(1),
  retention_days: z.number().int().min(1).max(365).default(7), is_active: z.boolean().default(true),
}).strict();
export const createPackageSchema = packageFields;
export const updatePackageSchema = packageFields.partial().refine(v => Object.keys(v).length > 0, 'Provide at least one field');
const customerFields = z.object({ name: z.string().trim().min(2).max(150), email: z.string().email().max(255).nullable().optional(), phone: z.string().trim().max(50).nullable().optional(), notes: text, is_active: z.boolean().default(true) }).strict();
export const createCustomerSchema = customerFields;
export const updateCustomerSchema = customerFields.partial().refine(v => Object.keys(v).length > 0, 'Provide at least one field');
export const createOrderSchema = z.object({ customer_id: id, package_id: id, event_id: id.nullable().optional(), quantity: z.number().int().min(1).max(10000).default(1), notes: text, idempotency_key: z.string().min(10).max(128) }).strict();
export const updateOrderSchema = z.object({ expected_revision: z.number().int().min(1), status: z.enum(['PENDING','CONFIRMED','COMPLETED','CANCELLED']).optional(), payment_status: z.enum(['UNPAID','PAID','REFUNDED']).optional(), notes: text, reason: z.string().trim().min(3).max(500).optional() }).strict().refine(v => v.status !== undefined || v.payment_status !== undefined || 'notes' in v, 'Provide at least one change').refine(v => (!v.status && !v.payment_status) || !!v.reason, 'Reason required for status or manual payment changes');
export const issueGallerySchema = z.object({ session_id: id, retention_days: z.number().int().min(1).max(365).optional() }).strict();
export const updateGallerySchema = z.object({ expires_at: z.string().datetime() }).strict();
export const linkSessionBusinessSchema = z.object({ customer_id: id.nullable().optional(), order_id: id.nullable().optional() }).strict();
export const createOperatorSchema = z.object({
  email: z.string().trim().email().max(255),
  full_name: z.string().trim().min(2).max(150),
  event_id: id.optional(),
  station_id: id.optional(),
}).strict().refine(value => !value.station_id || !!value.event_id, 'event_id is required when assigning a station');
export const updateOperatorSchema = z.object({
  full_name: z.string().trim().min(2).max(150).optional(),
  account_status: z.enum(['ACTIVE', 'SUSPENDED', 'DISABLED']).optional(),
  event_id: id.nullable().optional(),
  station_id: id.nullable().optional(),
}).strict().refine(value => Object.keys(value).length > 0, 'Provide at least one field').refine(value => !value.station_id || !!value.event_id, 'event_id is required when assigning a station');
