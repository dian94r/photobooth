import { z } from 'zod';

export const templateElementTypeSchema = z.enum([
  'BACKGROUND',
  'PHOTO_SLOT',
  'FRAME',
  'LOGO',
  'TEXT',
  'QR',
  'BARCODE',
  'DECORATION'
]);

export const templateElementSchema = z.object({
  id: z.string(),
  type: templateElementTypeSchema,
  x: z.number().min(0),
  y: z.number().min(0),
  width: z.number().positive(),
  height: z.number().positive(),
  rotation: z.number().default(0),
  z_index: z.number().int().default(0),
  opacity: z.number().min(0).max(1).default(1),
  color: z.string().optional(),
  font: z.string().optional(),
  font_size: z.number().positive().optional(),
  text: z.string().optional(),
  asset_id: z.string().optional(),
  slot_index: z.number().int().min(0).optional()
});

export const createTemplateSchema = z.object({
  name: z.string().min(2).max(100),
  canvas_width: z.number().int().min(200).max(4000).default(1200),
  canvas_height: z.number().int().min(200).max(4000).default(1800),
  dpi: z.number().int().default(300),
  background_color: z.string().default('#FFFFFF'),
  elements: z.array(templateElementSchema).min(1, 'At least one element is required')
});

export type TemplateElement = z.infer<typeof templateElementSchema>;
export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
