import { SessionState, StationState, PrinterState, PrintJobState, CameraState, AssetType, UserRole } from '../enums';

export interface BaseEntity {
  id: string;
  created_at: string;
  updated_at: string;
}

export interface Tenant extends BaseEntity {
  name: string;
  slug: string;
  logo_url?: string;
  is_active: boolean;
  retention_days: number;
  plan_tier: 'FREE' | 'PRO' | 'ENTERPRISE';
}

export interface UserProfile extends BaseEntity {
  tenant_id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: UserRole;
  avatar_url?: string;
}

export interface Event extends BaseEntity {
  tenant_id: string;
  name: string;
  code: string;
  description?: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  retention_days: number;
}

export interface Station extends BaseEntity {
  tenant_id: string;
  event_id: string;
  name: string;
  status: StationState;
  agent_id?: string;
  camera_id?: string;
  printer_id?: string;
  agent_version?: string;
  last_seen_at?: string;
}

export interface StationHeartbeatPayload {
  station_id: string;
  agent_version: string;
  status: StationState;
  camera_status: CameraState;
  printer_status: PrinterState;
  last_seen_at: string;
  pending_sync_jobs: number;
}

export interface Session extends BaseEntity {
  tenant_id: string;
  event_id: string;
  station_id: string;
  session_code: string;
  status: SessionState;
  customer_name?: string;
  customer_email?: string;
  template_id?: string;
  total_photos: number;
  completed_photos: number;
}

export interface Photo extends BaseEntity {
  tenant_id: string;
  session_id: string;
  slot_index: number;
  asset_type: AssetType;
  storage_path: string;
  file_name: string;
  file_size_bytes: number;
  mime_type: string;
  width: number;
  height: number;
  is_confirmed: boolean;
}

export interface PublicGalleryToken extends BaseEntity {
  tenant_id: string;
  session_id: string;
  token: string;
  expires_at: string;
  is_revoked: boolean;
  access_count: number;
  last_accessed_at?: string;
}

export interface PrintJob extends BaseEntity {
  tenant_id: string;
  session_id: string;
  station_id: string;
  printer_id: string;
  idempotency_key: string;
  status: PrintJobState;
  copies: number;
  image_url: string;
  retries: number;
  error_message?: string;
}

export interface AuditLog extends BaseEntity {
  tenant_id: string;
  actor_id?: string;
  actor_email?: string;
  action: string;
  entity_type: string;
  entity_id: string;
  payload: Record<string, unknown>;
  ip_address?: string;
}
