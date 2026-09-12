import { z } from 'zod';
import { StationState } from '@photobooth/shared';

export const createStationSchema = z.object({
  event_id: z.string().uuid(),
  name: z.string().min(2).max(100),
  status: z.nativeEnum(StationState).default(StationState.OFFLINE),
  camera_id: z.string().optional(),
  printer_id: z.string().optional()
});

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
