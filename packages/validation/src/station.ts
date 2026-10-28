import { z } from 'zod';
import { StationState } from '@photobooth/shared';

export const createStationSchema = z.object({
  event_id: z.string().uuid(),
  name: z.string().min(2).max(100),
  camera_id: z.string().uuid().nullable().optional(),
  printer_id: z.string().uuid().nullable().optional()
}).strict();

export const updateStationSchema = createStationSchema.partial().refine(value => Object.keys(value).length > 0, 'Provide at least one field');

export const stationHeartbeatSchema = z.object({
  station_id: z.string(),
  agent_version: z.string(),
  status: z.nativeEnum(StationState),
  camera_status: z.string(),
  printer_status: z.string(),
  last_seen_at: z.string().datetime().optional(),
  pending_sync_jobs: z.number().int().min(0).default(0)
});

export type CreateStationInput = z.infer<typeof createStationSchema>;
export type StationHeartbeatInput = z.infer<typeof stationHeartbeatSchema>;
