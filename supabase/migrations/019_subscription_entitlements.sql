-- 019_subscription_entitlements.sql
-- Phase 1 subscription and entitlement model. This migration is additive.
-- Apply 016, 017, and 018 in order before this migration; do not run it alone.

DO $$
BEGIN
  IF to_regprocedure('public.business_role()') IS NULL
     OR to_regprocedure('public.auth_tenant_id()') IS NULL
     OR to_regprocedure('public.business_mutation(text,text,uuid,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'Migration 019 requires migration 018_business_layer.sql and its preceding migrations'
      USING ERRCODE = '55000',
        HINT = 'Inspect migration history, apply missing prerequisites in order, then run 019. Do not create a placeholder business_role() or disable RLS.';
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.plan_catalog (
  plan_key text PRIMARY KEY CHECK (plan_key IN ('starter', 'professional', 'business')),
  display_name text NOT NULL,
  price_minor bigint,
  currency text NOT NULL DEFAULT 'IDR' CHECK (currency ~ '^[A-Z]{3}$'),
  max_stations integer CHECK (max_stations IS NULL OR max_stations > 0),
  max_events integer CHECK (max_events IS NULL OR max_events > 0),
  feature_printer boolean NOT NULL DEFAULT false,
  feature_advanced_analytics boolean NOT NULL DEFAULT false,
  feature_team boolean NOT NULL DEFAULT false,
  feature_custom_domain boolean NOT NULL DEFAULT false,
  feature_custom_integrations boolean NOT NULL DEFAULT false,
  feature_custom_branding boolean NOT NULL DEFAULT false,
  feature_configurable_gallery_expiry boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan_key text NOT NULL REFERENCES public.plan_catalog(plan_key),
  status text NOT NULL CHECK (status IN ('TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'EXPIRED', 'SUSPENDED')),
  trial_starts_at timestamptz,
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  canceled_at timestamptz,
  expires_at timestamptz,
  payment_verified boolean NOT NULL DEFAULT false,
  payment_source text,
  provider_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (trial_ends_at IS NULL OR trial_starts_at IS NULL OR trial_ends_at >= trial_starts_at),
  CHECK (current_period_end IS NULL OR current_period_start IS NULL OR current_period_end >= current_period_start)
);

CREATE TABLE IF NOT EXISTS public.operator_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  station_id uuid NOT NULL REFERENCES public.stations(id) ON DELETE CASCADE,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, profile_id, event_id, station_id)
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'ACTIVE';
DO $$ BEGIN
  ALTER TABLE public.profiles ADD CONSTRAINT profiles_account_status_check
    CHECK (account_status IN ('ACTIVE', 'SUSPENDED', 'DISABLED'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.guard_operator_assignment_tenant()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = NEW.profile_id AND tenant_id = NEW.tenant_id)
     OR NOT EXISTS (SELECT 1 FROM events WHERE id = NEW.event_id AND tenant_id = NEW.tenant_id)
     OR NOT EXISTS (SELECT 1 FROM stations WHERE id = NEW.station_id AND tenant_id = NEW.tenant_id) THEN
    RAISE EXCEPTION 'Assignment records must belong to the same tenant' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_operator_assignment_tenant ON public.operator_assignments;
CREATE TRIGGER guard_operator_assignment_tenant
  BEFORE INSERT OR UPDATE ON public.operator_assignments
  FOR EACH ROW EXECUTE FUNCTION public.guard_operator_assignment_tenant();

DROP TRIGGER IF EXISTS set_plan_catalog_timestamp ON public.plan_catalog;
CREATE TRIGGER set_plan_catalog_timestamp BEFORE UPDATE ON public.plan_catalog
  FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();
DROP TRIGGER IF EXISTS set_subscriptions_timestamp ON public.subscriptions;
CREATE TRIGGER set_subscriptions_timestamp BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();
DROP TRIGGER IF EXISTS set_operator_assignments_timestamp ON public.operator_assignments;
CREATE TRIGGER set_operator_assignments_timestamp BEFORE UPDATE ON public.operator_assignments
  FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

INSERT INTO public.plan_catalog
  (plan_key, display_name, price_minor, currency, max_stations, max_events,
   feature_printer, feature_advanced_analytics, feature_team, feature_custom_domain,
   feature_custom_integrations, feature_custom_branding, feature_configurable_gallery_expiry)
VALUES
  ('starter', 'Starter', 99000, 'IDR', 1, NULL, false, false, false, false, false, false, false),
   ('professional', 'Professional', 299000, 'IDR', 5, NULL, true, true, false, false, false, true, true),
  ('business', 'Business', NULL, 'IDR', NULL, NULL, true, true, true, true, true, true, true)
ON CONFLICT (plan_key) DO UPDATE SET
  display_name = EXCLUDED.display_name, price_minor = EXCLUDED.price_minor,
  currency = EXCLUDED.currency, max_stations = EXCLUDED.max_stations,
  max_events = EXCLUDED.max_events, feature_printer = EXCLUDED.feature_printer,
  feature_advanced_analytics = EXCLUDED.feature_advanced_analytics,
  feature_team = EXCLUDED.feature_team, feature_custom_domain = EXCLUDED.feature_custom_domain,
  feature_custom_integrations = EXCLUDED.feature_custom_integrations,
  feature_custom_branding = EXCLUDED.feature_custom_branding,
  feature_configurable_gallery_expiry = EXCLUDED.feature_configurable_gallery_expiry,
  is_active = EXCLUDED.is_active, updated_at = now();

ALTER TABLE public.plan_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operator_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_catalog_read ON public.plan_catalog FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY subscriptions_read ON public.subscriptions FOR SELECT TO authenticated USING (tenant_id = auth_tenant_id());
CREATE POLICY operator_assignments_read ON public.operator_assignments FOR SELECT TO authenticated USING (tenant_id = auth_tenant_id());

REVOKE INSERT, UPDATE, DELETE ON public.plan_catalog, public.subscriptions, public.operator_assignments FROM authenticated, anon;
REVOKE ALL ON public.subscriptions, public.operator_assignments FROM anon;
GRANT SELECT ON public.plan_catalog TO anon, authenticated;
GRANT SELECT ON public.subscriptions, public.operator_assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscriptions, public.operator_assignments TO service_role;

CREATE OR REPLACE FUNCTION public.effective_entitlement_context(p_tenant_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH target AS (
    SELECT CASE WHEN p_tenant_id IS NULL OR session_user = 'service_role' OR p_tenant_id = auth_tenant_id()
      THEN COALESCE(p_tenant_id, auth_tenant_id()) ELSE NULL::uuid END AS tenant_id
  ),
  current_subscription AS (
    SELECT s.id, s.plan_key, s.status, s.expires_at, s.current_period_end,
      p.max_stations, p.max_events, p.feature_printer, p.feature_advanced_analytics,
      p.feature_team, p.feature_custom_domain, p.feature_custom_integrations,
      p.feature_custom_branding, p.feature_configurable_gallery_expiry, s.updated_at
    FROM subscriptions s JOIN plan_catalog p ON p.plan_key = s.plan_key
    JOIN target t ON t.tenant_id = s.tenant_id
     WHERE s.status IN ('TRIALING', 'ACTIVE') AND p.is_active
       AND (s.status = 'TRIALING' OR s.payment_verified)
      AND (s.expires_at IS NULL OR s.expires_at > now())
      AND (s.current_period_end IS NULL OR s.current_period_end > now())
    ORDER BY s.updated_at DESC LIMIT 1
  )
  SELECT jsonb_build_object(
    'tenant_id', (SELECT tenant_id FROM target),
    'active', cs.id IS NOT NULL,
    'subscription_id', cs.id,
    'plan_key', cs.plan_key,
    'status', cs.status,
    'max_stations', cs.max_stations,
    'max_events', cs.max_events,
    'features', jsonb_build_object('printer', coalesce(cs.feature_printer,false), 'advanced_analytics', coalesce(cs.feature_advanced_analytics,false), 'team', coalesce(cs.feature_team,false), 'custom_domain', coalesce(cs.feature_custom_domain,false), 'custom_integrations', coalesce(cs.feature_custom_integrations,false), 'custom_branding', coalesce(cs.feature_custom_branding,false), 'configurable_gallery_expiry', coalesce(cs.feature_configurable_gallery_expiry,false))
  ) FROM current_subscription cs
  RIGHT JOIN (SELECT 1) fallback ON true;
$$;
REVOKE ALL ON FUNCTION public.effective_entitlement_context(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.effective_entitlement_context(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.effective_permission_context(p_tenant_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT effective_entitlement_context(p_tenant_id) || jsonb_build_object('role', (SELECT business_role()), 'account_status', (SELECT account_status FROM profiles WHERE user_id = auth.uid() AND tenant_id = COALESCE(p_tenant_id, auth_tenant_id()) LIMIT 1));
$$;
REVOKE ALL ON FUNCTION public.effective_permission_context(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.effective_permission_context(uuid) TO authenticated, service_role;

-- Deliberately invoker-only and unavailable to authenticated/anonymous users.
CREATE OR REPLACE FUNCTION public.test_set_subscription(p_tenant_id uuid, p_plan_key text, p_status text, p_expires_at timestamptz DEFAULT NULL)
RETURNS public.subscriptions LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE result subscriptions%ROWTYPE;
BEGIN
  IF current_user <> 'service_role' OR current_setting('app.environment', true) NOT IN ('dev', 'staging') THEN
    RAISE EXCEPTION 'Test subscription mutation is restricted to service_role in dev/staging' USING ERRCODE = '42501';
  END IF;
   INSERT INTO subscriptions(tenant_id, plan_key, status, expires_at, payment_verified, payment_source)
     VALUES (p_tenant_id, p_plan_key, p_status, p_expires_at, true, 'development_test')
  ON CONFLICT (tenant_id) DO UPDATE SET plan_key = EXCLUDED.plan_key, status = EXCLUDED.status, expires_at = EXCLUDED.expires_at, updated_at = now()
  RETURNING * INTO result;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.test_set_subscription(uuid, text, text, timestamptz) FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.test_set_subscription(uuid, text, text, timestamptz) TO service_role;
