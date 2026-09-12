import { z } from 'zod';
import { PrintJobState } from '@photobooth/shared';

export const createPrintJobSchema = z.object({
  session_id: z.string().uuid(),
  station_id: z.string().uuid(),
  printer_id: z.string(),
  copies: z.number().int().min(1).max(10).default(1),
  image_url: z.string().url().or(z.string().startsWith('data:image/')),
  idempotency_key: z.string().min(10).max(128)
});

export const updatePrintJobStatusSchema = z.object({
  status: z.nativeEnum(PrintJobState),
  error_message: z.string().optional()
});

export const reprintSchema = z.object({
  session_id: z.string().uuid(),
  station_id: z.string().uuid(),
  printer_id: z.string(),
  copies: z.number().int().min(1).max(5).default(1),
  reason: z.string().min(3).max(200)
});

export type CreatePrintJobInput = z.infer<typeof createPrintJobSchema>;
export type UpdatePrintJobStatusInput = z.infer<typeof updatePrintJobStatusSchema>;
export type ReprintInput = z.infer<typeof reprintSchema>;
