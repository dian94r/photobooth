-- 021_rls_active_context.sql
-- Authenticated direct reads must not bypass account/subscription state.

CREATE OR REPLACE FUNCTION public.auth_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp AS $$
  SELECT p.tenant_id
  FROM profiles p
  JOIN tenants t ON t.id = p.tenant_id AND t.is_active
  JOIN subscriptions s ON s.tenant_id = p.tenant_id
  JOIN plan_catalog pc ON pc.plan_key = s.plan_key AND pc.is_active
  WHERE p.user_id = auth.uid()
    AND p.account_status = 'ACTIVE'
    AND p.role IN ('PLATFORM_OWNER', 'TENANT_ADMIN', 'OPERATOR')
    AND s.status IN ('TRIALING', 'ACTIVE')
    AND (s.status = 'TRIALING' OR s.payment_verified)
    AND (s.expires_at IS NULL OR s.expires_at > now())
    AND (s.current_period_end IS NULL OR s.current_period_end > now())
  ORDER BY p.created_at, p.id
  LIMIT 1
$$;

DROP POLICY IF EXISTS operator_assignments_read ON public.operator_assignments;
CREATE POLICY operator_assignments_read ON public.operator_assignments
  FOR SELECT TO authenticated
  USING (
    tenant_id = auth_tenant_id()
    AND (
      profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid() AND tenant_id = auth_tenant_id())
      OR business_role() IN ('PLATFORM_OWNER', 'TENANT_ADMIN')
    )
  );

CREATE OR REPLACE FUNCTION public.guard_operator_assignment_tenant()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = NEW.profile_id AND tenant_id = NEW.tenant_id
      AND role = 'OPERATOR' AND account_status = 'ACTIVE'
  ) OR NOT EXISTS (SELECT 1 FROM events WHERE id = NEW.event_id AND tenant_id = NEW.tenant_id)
     OR NOT EXISTS (SELECT 1 FROM stations WHERE id = NEW.station_id AND tenant_id = NEW.tenant_id AND event_id = NEW.event_id) THEN
    RAISE EXCEPTION 'Assignment requires an active operator and matching tenant resources' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
