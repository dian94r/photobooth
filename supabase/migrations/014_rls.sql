-- 014_rls.sql
-- Row Level Security (RLS) configuration for multi-tenant isolation

-- Helper function: get tenant_id of the currently authenticated user
CREATE OR REPLACE FUNCTION auth_tenant_id()
RETURNS UUID AS $$
  SELECT tenant_id FROM profiles WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Enable RLS across all tables
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE template_elements ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE print_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. Tenants Policies
CREATE POLICY tenant_isolation_tenants ON tenants
  FOR ALL
  USING (id = auth_tenant_id());

-- 2. Profiles Policies
CREATE POLICY tenant_isolation_profiles ON profiles
  FOR ALL
  USING (tenant_id = auth_tenant_id());

-- 3. Events Policies
CREATE POLICY tenant_isolation_events ON events
  FOR ALL
  USING (tenant_id = auth_tenant_id());

-- 4. Stations Policies
CREATE POLICY tenant_isolation_stations ON stations
  FOR ALL
  USING (tenant_id = auth_tenant_id());

-- 5. Devices Policies
CREATE POLICY tenant_isolation_devices ON devices
  FOR ALL
  USING (tenant_id = auth_tenant_id());

-- 6. Templates Policies
CREATE POLICY tenant_isolation_templates ON templates
  FOR ALL
  USING (tenant_id = auth_tenant_id());

CREATE POLICY tenant_isolation_template_elements ON template_elements
  FOR ALL
  USING (tenant_id = auth_tenant_id());

-- 7. Sessions Policies
CREATE POLICY tenant_isolation_sessions ON sessions
  FOR ALL
  USING (tenant_id = auth_tenant_id());

-- 8. Photos Policies
-- Tenant staff have full access to photos in their tenant
CREATE POLICY tenant_isolation_photos ON photos
  FOR ALL
  USING (tenant_id = auth_tenant_id());

-- 9. Public Tokens Policies
-- Tenant staff have full management access
CREATE POLICY tenant_isolation_public_tokens ON public_tokens
  FOR ALL
  USING (tenant_id = auth_tenant_id());

-- Public unauthenticated access to VALID, UNEXPIRED public tokens
CREATE POLICY public_access_valid_tokens ON public_tokens
  FOR SELECT
  TO anon, authenticated
  USING (
    is_revoked = FALSE
    AND expires_at > NOW()
  );

-- Public unauthenticated access to photos tied to a valid public token
CREATE POLICY public_access_photos_via_token ON photos
  FOR SELECT
  TO anon, authenticated
  USING (
    asset_type = 'FINAL'
    AND EXISTS (
      SELECT 1 FROM public_tokens pt
      WHERE pt.session_id = photos.session_id
        AND pt.is_revoked = FALSE
        AND pt.expires_at > NOW()
    )
  );

-- 10. Print Jobs Policies
CREATE POLICY tenant_isolation_print_jobs ON print_jobs
  FOR ALL
  USING (tenant_id = auth_tenant_id());

-- 11. Sync Jobs Policies
CREATE POLICY tenant_isolation_sync_jobs ON sync_jobs
  FOR ALL
  USING (tenant_id = auth_tenant_id());

-- 12. Audit Logs Policies
CREATE POLICY tenant_isolation_audit_logs ON audit_logs
  FOR ALL
  USING (tenant_id = auth_tenant_id());
