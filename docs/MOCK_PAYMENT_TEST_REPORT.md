# Mock Payment and Subscription Testing

Date: 2026-10-28
Status: implementation and local automated verification complete; authenticated live Supabase/browser acceptance remains NOT VERIFIED.

## 1. Audit and scope

The application uses Next.js 14, Supabase Auth/Postgres/RLS, Zod, pnpm/Turbo, and the existing dashboard design system. Subscription authority already exists in migration 019, with active-context RLS in 021. Marketing prices are in `apps/web/lib/pricing.ts`; authoritative test checkout quotes come from `public.plan_catalog`, not browser fields. Customer packages/orders/payments belong to a different domain and are not used for SaaS subscription checkout.

The existing catalog advertises Starter Rp99,000/month, Professional Rp299,000/month and Business Custom. No production gateway, checkout transaction table, billing principal model, approved trial duration, renewal proration, or annual subscription activation service was found. Existing profiles and roles are reused. This feature does not create tenants, grant Admin roles, or implement onboarding for unprovisioned Google users.

## 2. Explicit test policy

| Item | Behavior |
|---|---|
| Eligible buyer | One unambiguous ACTIVE USER/TENANT_ADMIN/PLATFORM_OWNER profile in an active tenant; OPERATOR denied |
| Activation approver | ACTIVE PLATFORM_OWNER/TENANT_ADMIN in the same tenant; user purchase never grants Admin |
| Missing/expired subscription | Does not prevent an eligible admin from viewing or initiating test checkout |
| Price | Snapshot of active DB catalog; existing IDR catalog amounts are displayed in rupiah, matching pricing UI |
| Business quote | Disabled until an administrator configures a positive test amount; no production Business price is invented |
| Duration | Required DB `period_days`, explicitly chosen by test administrator, range 1..366 |
| Checkout timeout | Required DB `checkout_ttl_minutes`, explicitly chosen, range 1..1440 |
| Activation mode | Explicit `replace_from_activation`: PAID creates `PENDING_ACTIVATION`; admin approval starts/replaces period from DB time; no carry-forward, proration, or automatic trial |
| PAID | Atomically update transaction, existing subscription record, and audit |
| PENDING | Keep pending, grant nothing, preserve subscription |
| FAILED/CANCELLED/EXPIRED | Terminal; no new subscription grant; preserve any previously valid subscription |
| Expired deadline | Even a requested PAID result becomes EXPIRED; no activation |
| Manual EXPIRED simulation | Ends the mock checkout immediately and moves its deadline to no later than DB now |
| Duplicate PAID | Return the same transaction; never extend the period again |
| Plan/period change while pending | Reject stale subscription snapshots instead of overwriting later admin/subscription changes |
| Same-tenant parallel intent | One pending checkout per tenant; identical owner/plan intent reuses it, conflicting intent is rejected |
| Role changes | None; purchasing Business never promotes an Operator into Admin |

These are test-only rules, not approved production billing policies. Starter event quota remains unspecified and is displayed as pending configuration, not advertised as unlimited by checkout.

## 3. Safety boundaries

The backend requires all of `MOCK_PAYMENT_ENABLED=true`, `APP_ENV=development|test|staging`, and `NODE_ENV != production`. All mock routes check this before authentication, request parsing, or elevated DB access. Browser JSON cannot enable the feature. A production Next.js build always rejects the endpoints, including when the other flags are set.

The database has an independent singleton configuration, initially disabled and marked production. Only trusted database administrators/service_role can edit it. Checkout and settlement RPC execution is denied to authenticated/anon; server handlers supply the authenticated actor identity, never an actor/tenant from the body. Transaction RLS allows only the owning active admin to read their transactions.

Mock activations use `payment_source='mock_payment'`, `provider_reference='mock:<transaction UUID>'`, and `payment_verified=false`. This is deliberately not recorded as verified real money. Effective entitlements and tenant RLS recognize it only while DB mock mode is enabled in a non-production environment and a matching PAID transaction exists. The web permission resolver additionally refuses mock-source grants when runtime test mode is off or production.

Configuration changes, transaction changes, and activation before/after snapshots are audited. Audit insertion failure rolls back transaction/subscription mutation. Existing subscription rows are reused, not duplicated.

## 4. Changed file manifest

| File | Purpose |
|---|---|
| `.env.example` | Server-only flags, disabled by default |
| `supabase/migrations/022_mock_payments.sql` | Base settings/transactions/RLS and payment simulation boundary |
| `supabase/migrations/023_mock_payment_manual_activation.sql` | Separates PAID from activation, buyer/admin scope, pending activation, atomic admin approval and active entitlement evidence |
| `supabase/scripts/mock-payment-setup.sql` | Explicit isolated-project/admin/tenant/config opt-in; defaults to ROLLBACK |
| `packages/database/src/types/supabase.ts` | Additive table/RPC types |
| `apps/web/lib/backend/mock-payment-config.ts` | Runtime production deny boundary |
| `apps/web/lib/backend/mock-payments.ts` | Actor authorization, strict validation, quote normalization, safe errors and no-store responses |
| `apps/web/lib/backend/entitlements.ts` | Refuse mock entitlements outside runtime test mode |
| `apps/web/app/api/subscription/mock-payments/route.ts` | Overview/history GET and checkout POST |
| `apps/web/app/api/subscription/mock-payments/[id]/route.ts` | Owner-scoped detail GET |
| `apps/web/app/api/subscription/mock-payments/[id]/simulate/route.ts` | Explicit scenario POST |
| `apps/web/components/subscription/mock-payment-content.tsx` | Plans/review, checkout, all five scenarios, results, history, recovery and TEST MODE labels |
| `apps/web/components/dashboard/subscription-summary.tsx` | Identify mock subscriptions, not real gateway verification |
| `apps/web/app/(dashboard)/dashboard/subscription/page.tsx` | Integrate test checkout in existing subscription page |
| `apps/web/app/(dashboard)/dashboard/subscription/mock-checkout/[id]/page.tsx` | Authenticated checkout/result route |
| `packages/database/src/mock-payment.test.ts` | Actual PGlite/Postgres transaction, RLS and lifecycle tests |
| `packages/database/src/mock-payment-api.test.ts` | Next response contracts, validation, actor scope and environment tests with mocked auth/SDK |
| `packages/database/src/mock-source-entitlements.test.ts` | Runtime mock-grant revocation and production isolation |
| `docs/MOCK_PAYMENT_TEST_REPORT.md` | This report |

No authentication-provider change, customer-order payment change, real payment key, remote migration execution, or production data mutation was performed. Earlier auth/login changes in the working tree are separate from this feature.

## 5. Setup on an isolated test project

1. Verify the project connection and migration history. Apply only missing migrations in order through 022, then apply 023 once. Do not blindly rerun existing migrations.
2. Configure valid existing Supabase server credentials in the local environment; keep the service-role key server-only. No payment-provider credential is needed.
3. Set these backend variables in `apps/web/.env.local` and restart the dev server:

```dotenv
APP_ENV=development
MOCK_PAYMENT_ENABLED=true
```

4. Review `supabase/scripts/mock-payment-setup.sql`. Fill the selected environment, existing Auth admin user UUID, tenant UUID, isolated-project confirmation, period days and timeout minutes. Optionally configure a Business test quote. There is no default chosen duration or custom price in this setup script.
5. Execute the script first with its final ROLLBACK intact. After reviewing it on an isolated test project, explicitly change that ROLLBACK to COMMIT to persist the opt-in. Do not run against a shared/production project.
6. Run `pnpm --filter @photobooth/web dev`. A production `next start` build intentionally cannot be used to simulate payment, including on staging.
7. Sign in as the configured active buyer/admin and open `/dashboard/subscription`. Select a package, review its DB quote and configured duration, then create checkout.
8. Select Simulasi PAID, FAILED, PENDING, or CANCELLED. PAID creates `PENDING_ACTIVATION`; the buyer cannot approve it. An authorized admin reviews the queue and explicitly approves it.
9. Reload to verify durable state and inspect the 50 most recent owned transactions. Legacy PAID rows remain review-only and cannot be activated by the new RPC.

Accounts without an authorized tenant profile still need legitimate provisioning. This feature does not bypass the membership errors diagnosed earlier.

## 6. API contract

| Method/path | Input/result |
|---|---|
| GET `/api/subscription/mock-payments` | `{test_mode:true, overview:{enabled,environment,period_days,checkout_ttl_minutes,activation_mode,plans,subscription,transactions}}` |
| POST same path | Strict `{plan_key,idempotency_key}`; returns persisted transaction |
| GET `/api/subscription/mock-payments/[id]` | Owner/tenant-scoped transaction and current subscription; no state mutation |
| POST `/api/subscription/mock-payments/[id]/simulate` | Strict `{status}`; returns actual payment and separate activation/subscription state |
| GET `/api/subscription/mock-payments/approvals` | Same-tenant admin-only PAID transactions awaiting activation |
| POST `/api/subscription/mock-payments/[id]/activate` | Strict `{}`; same-tenant admin-only atomic activation |

Supplying amount, role, tenant, payment verification, or arbitrary activation fields is rejected. Responses are no-store. Missing test schema/configuration returns 503; unavailable runtime returns 404; missing login returns 401; ineligible membership returns 403; state conflicts return 409. Raw DB errors are not exposed.

## 7. Test plan and actual results

Command: `pnpm --filter @photobooth/database test`.

**119 tests passed in 9 files:** 20 manual-approval/PAY tests, 25 base mock-payment SQL tests, 22 mocked API tests, 4 mock-source resolver tests, and 48 existing auth/dashboard/operational/business/subscription regressions. PGlite fixtures apply migrations 002-023 with explicit storage/auth fixtures and grants. No live user credentials or real email/payment was used.

| ID | Scenario | Actual verification | Status |
|---|---|---|---|
| MP-01 | Checkout then PAID | Persisted quote and PAID state; subscription is `PENDING_ACTIVATION`, not ACTIVE | PASS, local SQL |
| MP-02 | FAILED/CANCELLED/PENDING | No new benefit or alteration of existing expired subscription | PASS, local SQL |
| MP-03 | Forced EXPIRED and actual deadline expiry | No activation; later success denied; expired pending intent can be replaced | PASS, local SQL |
| MP-04 | Unknown/inactive plan, Business without quote, invalid status | Rejected; no activation | PASS, SQL/API |
| MP-05 | Forged amount, tenant, verification or initial PAID input | Strict body rejected before mutation RPC | PASS, mocked API |
| MP-06 | Anonymous/Operator/USER/disabled profile | Denied before elevated client use | PASS, mocked API and SQL |
| MP-07 | Foreign actor/tenant transaction | No visibility or settlement; scoped queries and RLS tested | PASS, SQL/mocked API |
| MP-08 | Repeated checkout/success | Same transaction and expiry; no duplicate activation | PASS, local SQL |
| MP-09 | Two pending intents | Reuse or conflict under tenant lock/unique index | PASS, single-connection SQL; multi-connection NOT TESTED |
| MP-10 | Reload/detail/success-URL bypass | Detail GET makes no settlement call; persisted transaction remains authoritative | PASS, mocked API and SQL; authenticated browser reload NOT TESTED |
| MP-11 | DB/audit failure | Transaction/subscription/audit rollback checked | PASS, injected SQL failure |
| MP-12 | Changed subscription since checkout | Stale checkout rejected without overwriting later state | PASS, local SQL |
| MP-13 | Admin activation/renewal/plan change | Admin approval reuses existing row and starts period; duplicate approval does not extend | PASS, local SQL |
| MP-14 | Subscription expiry/reactivation | Expired mock loses features, valid PAID activation restores allowed context | PASS, local SQL |
| MP-15 | Disable DB config / production DB config | Mock entitlements and creation denied; non-mock source preserved | PASS, local SQL |
| MP-16 | Production runtime with mock flags accidentally set | All four API surfaces return 404 before auth/DB | PASS, automated plus actual production-server HTTP |
| MP-17 | Backend mock flag disabled | Mock entitlements refused even if DB snapshot reports active | PASS, resolver tests |
| MP-18 | Catalog/API/UI response agreement | Quote normalization is 99000 rupiah, nested history/config contract checked | PASS, API contract test; authenticated visual check NOT TESTED |

### Actual browser/HTTP checks

- Dev server with default flags: overview GET, checkout POST, detail GET, simulate POST each returned 404 `Mock payment is disabled`, including requests containing a forged enable flag.
- Built app started with `APP_ENV=test MOCK_PAYMENT_ENABLED=true ... next start -p 3100`: all four surfaces still returned 404. These were actual localhost browser fetches, not intercepted responses.
- Expected 404 network console entries during these negative tests are not evidence of an uncaught application exception.
- Authenticated happy-path browser and live Supabase acceptance were not run: the connected database/credentials were not provisioned or mutated for this task. Earlier diagnostics found missing migrations and an invalid server admin key; these must be resolved and verified by an authorized administrator.

### Build verification

- `pnpm build`: PASS, web and agent build tasks completed.
- Web TypeScript `pnpm exec tsc --noEmit --pretty false`: PASS.
- `pnpm --filter @photobooth/web lint`: PASS with existing image/font warnings.
- `git diff --check`: PASS.
- Existing workspace-wide shared-package lint/test configuration gaps were not changed; no new framework/dependency was installed.

## 8. Integration defects corrected

- Normalized the SQL overview's nested config/quote fields into one stable API/UI contract.
- Corrected IDR rendering to use the existing pricing formatter instead of dividing rupiah amounts by 100.
- Made PENDING a non-mutating scenario and EXPIRED an explicit safe test scenario; neither grants access.
- Added a backend mock-source entitlement deny even if a copied database snapshot mistakenly reports active.
- Exposed schema/configuration failures as 503 rather than an unexplained 500.
- Preserved unknown Starter event quota as unresolved rather than showing it as unlimited.

## 9. Disable, rollback and production checklist

Set `MOCK_PAYMENT_ENABLED=false`, set `APP_ENV=production` for production, restart, and use a production build. Also disable the database setting explicitly as an authorized DB administrator:

```sql
BEGIN;
UPDATE public.mock_payment_settings
SET enabled = false, environment = 'production'
WHERE singleton = true;
COMMIT;
```

Do both backend and DB steps. Database authorization cannot infer a deployment's Node environment; do not copy enabled test settings into production. Disabling retains transaction/audit/history rows but revokes mock benefits. Do not delete users, photos, sessions, or subscription history to roll back testing.

The setup script is a dry run by default. PAID only creates a pending-activation record; an authorized admin approval can replace a previous test subscription, while its original snapshot is kept in the transaction/audit. Restoration of an existing subscription is a separate authorized DB action after reviewing that snapshot and subsequent changes, not an automatic blind rollback. Do not convert mock rows to `payment_verified=true` as a substitute for a real billing integration.

Remaining release decisions: production billing principal/tenant onboarding, real provider verification, real monthly/yearly/proration/refund policy, Starter event quota, Business approved pricing/seat limits, real multi-connection concurrency tests, and authenticated staging browser acceptance.

This implementation does not integrate a bank, e-wallet, QRIS or payment gateway. It verifies internal persisted state and authorization only within the stated test scope.
