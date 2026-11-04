-- Isolated NON-PRODUCTION project only. This changes GLOBAL mock settings.
-- Replace every opt-in below after checking the connected project explicitly.
-- This script intentionally ROLLBACKs. Review results before a separately approved commit.
-- No real money, proration, carry-forward, or Business quota defaults are implied.
BEGIN;
DO $$
DECLARE
  selected_environment text := 'REPLACE_WITH_development_test_OR_staging';
  selected_actor uuid := NULL; -- Explicit auth user UUID of an existing active admin.
  selected_tenant uuid := NULL; -- Explicit tenant UUID; never a blanket seeded tenant.
   confirmation text := 'REPLACE_WITH_ISOLATED_TEST_PROJECT_CONFIRMED';
   selected_period_days integer := NULL; -- Explicit test period, 1..366 days.
   selected_checkout_ttl_minutes integer := NULL; -- Explicit timeout, 1..1440 minutes.
   selected_business_amount bigint := NULL; -- Optional TEST quote in rupiah; not a production price.
BEGIN
  IF current_user NOT IN ('postgres','service_role') THEN
    RAISE EXCEPTION 'Run only as postgres or service_role';
  END IF;
  IF confirmation <> 'ISOLATED_TEST_PROJECT_CONFIRMED'
    OR selected_environment NOT IN ('development','test','staging')
     OR selected_actor IS NULL OR selected_tenant IS NULL
     OR selected_period_days IS NULL OR selected_checkout_ttl_minutes IS NULL THEN
    RAISE EXCEPTION 'Explicit isolated test-project, environment, actor and tenant opt-in required';
  END IF;
  IF public.mock_payment_admin_tenant(selected_actor) IS DISTINCT FROM selected_tenant THEN
    RAISE EXCEPTION 'Selected actor must be the unambiguous active admin of selected tenant';
  END IF;
  UPDATE public.mock_payment_settings SET enabled=true,environment=selected_environment,
    period_days=selected_period_days,checkout_ttl_minutes=selected_checkout_ttl_minutes,activation_mode='replace_from_activation',
    business_amount_minor=selected_business_amount WHERE singleton;
END $$;
SELECT public.mock_payments_enabled() AS checkout_enabled;
SELECT * FROM public.mock_payment_settings;
ROLLBACK;
