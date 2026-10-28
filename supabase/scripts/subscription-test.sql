-- Development/staging only. Execute as the service_role database role from a
-- protected SQL editor. Never grant this function to authenticated/anon.
-- Replace the UUID before running. The helper rejects production environment.

BEGIN;
SET LOCAL app.environment = 'staging';

-- Scenario A/B/C/D: choose starter, professional, or business; EXPIRED blocks
-- new writes while preserving historical rows; ACTIVE re-enables entitlements.
SELECT public.test_set_subscription(
  '11111111-1111-1111-1111-111111111111'::uuid,
  'business', -- starter | professional | business
  'ACTIVE',   -- TRIALING | ACTIVE | PAST_DUE | CANCELED | EXPIRED | SUSPENDED
  now() + interval '30 days'
);

-- Scenario E: disable an operator without deleting their profile or history.
-- UPDATE public.profiles
-- SET account_status = 'DISABLED', updated_at = now()
-- WHERE tenant_id = '11111111-1111-1111-1111-111111111111'::uuid
--   AND user_id = 'REPLACE_OPERATOR_AUTH_USER_UUID'::uuid
--   AND role = 'OPERATOR';

-- Scenario F: role changes are service-role/database-admin operations only.
-- Keep new team members OPERATOR; do not promote through the web API.
-- UPDATE public.profiles
-- SET role = 'OPERATOR', updated_at = now()
-- WHERE id = 'REPLACE_PROFILE_UUID'::uuid;

-- Record sensitive manual test changes in the audit stream.
-- INSERT INTO public.audit_logs(tenant_id, actor_id, actor_email, action,
--   entity_type, entity_id, payload)
-- VALUES ('11111111-1111-1111-1111-111111111111'::uuid,
--   NULL, 'staging-admin', 'SUBSCRIPTION_TEST_OVERRIDE', 'SUBSCRIPTION',
--   '11111111-1111-1111-1111-111111111111',
--   jsonb_build_object('plan_key', 'business', 'status', 'ACTIVE'));

COMMIT;

-- Rollback to an inactive state (run separately, also in staging only):
-- BEGIN;
-- SET LOCAL app.environment = 'staging';
-- SELECT public.test_set_subscription(
--   '11111111-1111-1111-1111-111111111111'::uuid,
--   'starter', 'EXPIRED', now() - interval '1 day'
-- );
-- COMMIT;
