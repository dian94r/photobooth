-- 007_templates.sql
CREATE TABLE IF NOT EXISTS templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  canvas_width INTEGER NOT NULL DEFAULT 1200,
  canvas_height INTEGER NOT NULL DEFAULT 1800,
  dpi INTEGER NOT NULL DEFAULT 300,
  background_color VARCHAR(20) NOT NULL DEFAULT '#FFFFFF',
  preview_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS template_elements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
  type VARCHAR(30) NOT NULL CHECK (type IN ('BACKGROUND', 'PHOTO_SLOT', 'FRAME', 'LOGO', 'TEXT', 'QR', 'BARCODE', 'DECORATION')),
  x NUMERIC(10, 2) NOT NULL DEFAULT 0,
  y NUMERIC(10, 2) NOT NULL DEFAULT 0,
  width NUMERIC(10, 2) NOT NULL,
  height NUMERIC(10, 2) NOT NULL,
  rotation NUMERIC(6, 2) NOT NULL DEFAULT 0,
  z_index INTEGER NOT NULL DEFAULT 0,
  opacity NUMERIC(3, 2) NOT NULL DEFAULT 1.0,
  color VARCHAR(50),
  font VARCHAR(100),
  font_size NUMERIC(6, 2),
  text TEXT,
  asset_id TEXT,
  slot_index INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_templates_timestamp
BEFORE UPDATE ON templates
FOR EACH ROW
EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_template_elements_timestamp
BEFORE UPDATE ON template_elements
FOR EACH ROW
EXECUTE FUNCTION trigger_set_timestamp();

CREATE INDEX idx_templates_tenant ON templates(tenant_id);
CREATE INDEX idx_template_elements_template ON template_elements(template_id);
