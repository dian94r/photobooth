-- 011_print_jobs.sql
CREATE TABLE IF NOT EXISTS print_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  station_id UUID NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
  printer_id VARCHAR(100) NOT NULL,
  idempotency_key VARCHAR(128) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'PROCESSING', 'PRINTING', 'PRINTED', 'FAILED', 'CANCELLED', 'RETRYING')),
  copies INTEGER NOT NULL DEFAULT 1,
  image_url TEXT NOT NULL,
  retries INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_print_jobs_tenant_idempotency UNIQUE (tenant_id, idempotency_key)
);

CREATE TRIGGER set_print_jobs_timestamp
BEFORE UPDATE ON print_jobs
FOR EACH ROW
EXECUTE FUNCTION trigger_set_timestamp();

CREATE INDEX idx_print_jobs_tenant ON print_jobs(tenant_id);
CREATE INDEX idx_print_jobs_session ON print_jobs(session_id);
CREATE INDEX idx_print_jobs_status ON print_jobs(status);
CREATE INDEX idx_print_jobs_station ON print_jobs(station_id);
