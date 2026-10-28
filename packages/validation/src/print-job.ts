import { z } from 'zod';
import { PrintJobState } from '@photobooth/shared';

export const createPrintJobSchema = z.object({
  session_id: z.string().uuid(),
  station_id: z.string().uuid(),
  printer_id: z.string().uuid(),
  copies: z.number().int().min(1).max(10).default(1),
  photo_id: z.string().uuid(),
  idempotency_key: z.string().min(10).max(128),
  reason: z.string().min(3).max(200).optional(),
}).strict();

export const updatePrintJobStatusSchema = z.object({
  status: z.nativeEnum(PrintJobState),
  error_message: z.string().optional()
});

export const reprintSchema = z.object({
  session_id: z.string().uuid(),
  station_id: z.string().uuid(),
  printer_id: z.string().uuid(),
  photo_id: z.string().uuid(),
  idempotency_key: z.string().min(10).max(128),
  copies: z.number().int().min(1).max(5).default(1),
  reason: z.string().min(3).max(200)
}).strict();

export type CreatePrintJobInput = z.infer<typeof createPrintJobSchema>;
export type UpdatePrintJobStatusInput = z.infer<typeof updatePrintJobStatusSchema>;
export type ReprintInput = z.infer<typeof reprintSchema>;
