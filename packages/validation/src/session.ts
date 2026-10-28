import { z } from 'zod';
import { SessionState } from '@photobooth/shared';

export const startSessionSchema = z.object({
  event_id: z.string().uuid(),
  station_id: z.string().uuid(),
  template_id: z.string().uuid().optional(),
  customer_name: z.string().max(100).optional(),
  customer_email: z.string().email().optional()
}).strict();

export const updateSessionSchema = z.object({
  customer_name: z.string().max(100).nullable().optional(),
  customer_email: z.string().email().nullable().optional(),
  status: z.enum(['READY', 'SHOOTING', 'PREVIEW', 'CONFIRMED', 'FAILED', 'RETRY']).optional(),
  expected_status: z.nativeEnum(SessionState).optional(),
}).strict().refine(value => Object.keys(value).length > 0, 'Provide at least one field');

export const updateSessionStateSchema = z.object({
  status: z.nativeEnum(SessionState),
  error_message: z.string().optional()
});

export const capturePhotoSchema = z.object({
  slot_index: z.number().int().min(0).max(10),
  image_data_url: z.string().startsWith('data:image/'),
  width: z.number().int().positive(),
  height: z.number().int().positive()
});

export type StartSessionInput = z.infer<typeof startSessionSchema>;
export type UpdateSessionStateInput = z.infer<typeof updateSessionStateSchema>;
export type CapturePhotoInput = z.infer<typeof capturePhotoSchema>;
