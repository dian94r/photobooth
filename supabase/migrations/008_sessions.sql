-- 008_sessions.sql
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  station_id UUID NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
  session_code VARCHAR(30) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'CREATED' CHECK (status IN (
    'CREATED', 'READY', 'SHOOTING', 'PREVIEW', 'CONFIRMED',
    'PROCESSING', 'PRINTING', 'PRINTED', 'COMPLETED', 'FAILED', 'RETRY'
  )),
  customer_name VARCHAR(150),
  customer_email VARCHAR(255),
  template_id UUID REFERENCES templates(id) ON DELETE SET NULL,
  total_photos INTEGER NOT NULL DEFAULT 3,
  completed_photos INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_sessions_tenant_code UNIQUE (tenant_id, session_code)
);

CREATE TRIGGER set_sessions_timestamp
BEFORE UPDATE ON sessions
FOR EACH ROW
EXECUTE FUNCTION trigger_set_timestamp();

CREATE INDEX idx_sessions_tenant ON sessions(tenant_id);
CREATE INDEX idx_sessions_event ON sessions(event_id);
CREATE INDEX idx_sessions_station ON sessions(station_id);
CREATE INDEX idx_sessions_status ON sessions(status);
CREATE INDEX idx_sessions_code ON sessions(session_code);
