-- apps/agent/src/database/migrations/001_initial.sql
CREATE TABLE IF NOT EXISTS local_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  retention_days INTEGER DEFAULT 7,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS local_sessions (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  station_id TEXT NOT NULL,
  session_code TEXT NOT NULL,
  status TEXT NOT NULL,
  customer_name TEXT,
  customer_email TEXT,
  total_photos INTEGER DEFAULT 3,
  completed_photos INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  synced INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS local_photos (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  slot_index INTEGER NOT NULL,
  asset_type TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER DEFAULT 0,
  is_confirmed INTEGER DEFAULT 0,
  synced INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_print_jobs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  printer_id TEXT NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL,
  copies INTEGER DEFAULT 1,
  file_path TEXT NOT NULL,
  retries INTEGER DEFAULT 0,
  error_message TEXT,
  synced INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_sync_jobs (
  id TEXT PRIMARY KEY,
  job_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT DEFAULT 'PENDING',
  retries INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
