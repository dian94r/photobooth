-- 009_photos.sql
CREATE TABLE IF NOT EXISTS photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  slot_index INTEGER NOT NULL DEFAULT 0,
  asset_type VARCHAR(30) NOT NULL CHECK (asset_type IN ('ORIGINAL', 'PROCESSED', 'FINAL', 'THUMBNAIL')),
  storage_path TEXT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  mime_type VARCHAR(50) NOT NULL DEFAULT 'image/jpeg',
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  is_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_photos_timestamp
BEFORE UPDATE ON photos
FOR EACH ROW
EXECUTE FUNCTION trigger_set_timestamp();

CREATE INDEX idx_photos_session ON photos(session_id);
CREATE INDEX idx_photos_tenant ON photos(tenant_id);
CREATE INDEX idx_photos_type ON photos(asset_type);
