import { z } from 'zod';

const eventFieldsSchema = z.object({
  name: z.string().min(2, 'Event name must be at least 2 characters').max(100),
  code: z.string().min(2).max(20).regex(/^[A-Z0-9_-]+$/, 'Event code must be alphanumeric uppercase'),
  description: z.string().max(500).optional(),
  start_date: z.string().datetime(),
  end_date: z.string().datetime(),
  retention_days: z.number().int().min(1).max(365).default(7),
  is_active: z.boolean().default(true)
}).strict();

export const createEventSchema = eventFieldsSchema.refine(value => Date.parse(value.end_date) > Date.parse(value.start_date), {
  message: 'End date must follow start date', path: ['end_date'],
});

export const updateEventSchema = eventFieldsSchema.partial().refine(value => Object.keys(value).length > 0, 'Provide at least one field')
  .refine(value => !value.start_date || !value.end_date || Date.parse(value.end_date) > Date.parse(value.start_date), {
    message: 'End date must follow start date', path: ['end_date'],
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
