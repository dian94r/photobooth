-- 005_stations.sql
CREATE TABLE IF NOT EXISTS stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'OFFLINE' CHECK (status IN ('OFFLINE', 'ONLINE', 'READY', 'BUSY', 'ERROR', 'MAINTENANCE')),
  agent_id VARCHAR(100),
  camera_id VARCHAR(100),
  printer_id VARCHAR(100),
  agent_version VARCHAR(30),
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_stations_event_name UNIQUE (event_id, name)
);

CREATE TRIGGER set_stations_timestamp
BEFORE UPDATE ON stations
FOR EACH ROW
EXECUTE FUNCTION trigger_set_timestamp();

CREATE INDEX idx_stations_event ON stations(event_id);
CREATE INDEX idx_stations_tenant ON stations(tenant_id);
CREATE INDEX idx_stations_status ON stations(status);
