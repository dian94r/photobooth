-- 020_authorization_mutation_boundary.sql
-- Make the guarded RPCs the only authenticated mutation boundary. Reads remain
-- available for retention, renewal, and historical operations.

ALTER FUNCTION public.operational_mutation(text, text, uuid, jsonb)
  SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE INSERT, UPDATE, DELETE ON
  public.tenants, public.events, public.stations, public.devices,
  public.templates, public.template_elements, public.sessions, public.photos,
  public.print_jobs, public.sync_jobs, public.audit_logs
FROM authenticated, anon;

CREATE OR REPLACE FUNCTION public.assert_active_entitlement_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE context jsonb;
BEGIN
  -- Service-role jobs are trusted server operations. Authenticated RPC calls
  -- still carry auth.uid() even while the guarded function runs as definer.
  -- Seed/migration maintenance runs as the database owner. Only an
  -- authenticated caller needs subscription enforcement here; guarded RPCs
  -- and service-role provisioning remain responsible for their own checks.
  IF auth.uid() IS NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM profiles
    WHERE user_id = auth.uid()
      AND tenant_id = COALESCE(NEW.tenant_id, OLD.tenant_id)
      AND account_status = 'ACTIVE'
      AND role IN ('PLATFORM_OWNER', 'TENANT_ADMIN', 'OPERATOR')
  ) OR NOT EXISTS (
    SELECT 1 FROM tenants
    WHERE id = COALESCE(NEW.tenant_id, OLD.tenant_id) AND is_active
  ) THEN
    RAISE EXCEPTION 'Active tenant membership required' USING ERRCODE = '42501';
  END IF;
  context := effective_entitlement_context(COALESCE(NEW.tenant_id, OLD.tenant_id));
  IF COALESCE((context->>'active')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Verified active subscription required' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND tenant_id = COALESCE(NEW.tenant_id, OLD.tenant_id) AND role = 'OPERATOR') THEN
    IF TG_TABLE_NAME = 'sessions' AND NOT EXISTS (
      SELECT 1 FROM operator_assignments a JOIN profiles p ON p.id = a.profile_id
      WHERE a.tenant_id = COALESCE(NEW.tenant_id, OLD.tenant_id) AND a.profile_id = p.id
        AND p.user_id = auth.uid() AND a.event_id = NEW.event_id AND a.station_id = NEW.station_id AND a.active
    ) THEN
      RAISE EXCEPTION 'Resource assignment required' USING ERRCODE = '42501';
    ELSIF TG_TABLE_NAME IN ('photos','print_jobs') AND NOT EXISTS (
      SELECT 1 FROM sessions s JOIN operator_assignments a ON a.event_id = s.event_id AND a.station_id = s.station_id AND a.tenant_id = s.tenant_id
      JOIN profiles p ON p.id = a.profile_id
      WHERE s.id = COALESCE((to_jsonb(NEW)->>'session_id')::uuid, (to_jsonb(OLD)->>'session_id')::uuid)
        AND s.tenant_id = COALESCE(NEW.tenant_id, OLD.tenant_id)
        AND p.user_id = auth.uid() AND a.active
    ) THEN
      RAISE EXCEPTION 'Resource assignment required' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF TG_TABLE_NAME = 'stations' AND TG_OP = 'INSERT'
     AND (context->>'max_stations') IS NOT NULL
     AND (SELECT count(*) FROM stations WHERE tenant_id = NEW.tenant_id) >= (context->>'max_stations')::int THEN
    RAISE EXCEPTION 'Station quota reached for this plan' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.assert_active_entitlement_write() FROM PUBLIC;

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'events','stations','devices','templates','template_elements','sessions',
    'photos','print_jobs','packages','customers','orders'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS require_active_entitlement_write ON public.%I', table_name);
    EXECUTE format(
      'CREATE TRIGGER require_active_entitlement_write BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.assert_active_entitlement_write()',
      table_name
    );
  END LOOP;
END $$;

-- These are authoritative server mutations and must not be client-writable.
REVOKE INSERT, UPDATE, DELETE ON public.subscriptions, public.plan_catalog,
  public.operator_assignments FROM authenticated, anon;
