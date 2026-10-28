# Bug Fix and Regression Report

Date: 2026-10-28
Sources: `docs/QA_AUDIT_REPORT.md`, `docs/PHOTOBOOTH_QA_AUDIT_REPORT.md`, focused source audit, local browser smoke tests, and PGlite regression tests.

## A. Summary

| Metric | Result |
|---|---:|
| Issues consolidated | 18 |
| Issues fixed and verified in this cycle | 8 |
| Previously fixed issues rechecked | 13 |
| Remaining P0/P1 issues | 6 |
| Blocked/not verifiable issues | 7 |
| Database regression tests | 29/29 PASS |
| Web typecheck | PASS |
| Web lint | PASS with existing image/font warnings |
| Production build | PASS (`pnpm build`) |
| Root lint/test | BLOCKED by `packages/shared` tooling |

No production data, real payment, real invitation email, hardware, or deployed Supabase environment was used.

## B. Issue details and root causes

| ID | Issue | Severity | Root cause | Fix/status |
|---|---|---|---|---|
| BF-001 | Operator could read unassigned session detail/photos/print data | P1 | Detail endpoint checked tenant/role but not operator assignment | Assignment checks added to session detail GET/PATCH; verified by typecheck/build and database policy tests |
| BF-002 | Operator could read unassigned print jobs/signed FINAL assets | P1 | Print list/detail lacked assignment filtering | Assignment filtering/checks added; verified locally; live role test remains blocked |
| BF-003 | Operator could access Team Management API | P1 | Team route checked plan feature but not admin role | Team API now requires `PLATFORM_OWNER` or `TENANT_ADMIN`; typecheck/lint pass |
| BF-004 | Direct RLS reads bypassed account/subscription state | P1 | Policies depended only on tenant ID | Migration `021_rls_active_context.sql` adds active account/tenant/subscription context and assignment read policy; 29 DB tests pass |
| BF-005 | Assignment could target disabled/non-operator profile | P1 | Assignment trigger checked only tenant/resource IDs | Trigger now requires active OPERATOR and matching event/station; DB regression passes |
| BF-006 | Dashboard `printsToday` and lifetime prints used different units | P1 | Today used count of jobs; lifetime summed copies | Today now sums `copies`, matching lifetime unit; typecheck/lint pass; live KPI test blocked |
| BF-007 | Team provisioning could leave orphaned Auth/profile after assignment/audit failure | P1 | Separate Auth/profile/assignment/audit operations without cleanup | Compensating cleanup added for assignment/audit failure; live Auth failure injection not available; NOT VERIFIED |
| BF-019 | Dashboard `printsToday` counted jobs while lifetime metric summed copies | P1 | Different query units for the same KPI concept | Today now sums `copies`; typecheck/build pass; live KPI data test blocked |
| BF-008 | Missing favicon generated browser 404 | P2 | No Next app icon | Added `apps/web/app/icon.svg`; browser retest had no console errors |
| BF-009 | Dialog lacked ARIA semantics/Escape handling | P1 | Generic dialog had no dialog attributes or keyboard close | Added dialog semantics, labels, and Escape handler; lint/typecheck pass |
| BF-010 | Footer privacy/terms routes missing | P1 | Links existed without pages | Added `/privacy` and `/terms`; build includes both routes |
| BF-011 | OAuth callback accepted external `next` redirect | P1 | Query parameter used directly in redirect | Internal-path validation added |
| BF-012 | OAuth users were auto-bound to seeded tenant | P1 | Callback selected `Quincy Studio` for unprovisioned users | Removed hardcoded tenant provisioning; unprovisioned accounts fail closed |
| BF-013 | FAQ/toast/button accessibility defects | P2 | Missing ARIA state/close label/default button type | Fixed in shared components; lint pass |
| BF-014 | Raw DB errors could leak internals / auth errors became 500 | P2 | `checkDb` exposed messages and resolver threw generic errors | Safe error mapping added; typecheck pass |
| BF-015 | No selected-slot retake | P1 | FSM/photo model treats original slot as immutable and UI only abandons session | NOT FIXED; requires approved retake/FSM/storage replacement design |
| BF-016 | Caller-controlled print `image_url` accepted by RPC | P1 | RPC trusts URL even after validating photo ownership | NOT FIXED; requires deriving signed URL from confirmed photo/storage path without breaking existing tests |
| BF-017 | Heartbeat/sync/physical print path not operational | P0 | Agent does not transmit heartbeat, sync is disabled, no cloud queue consumer/ack | NOT FIXED/BLOCKED on agent protocol and hardware deployment |
| BF-018 | Multi-membership tenant resolution ambiguous | P1 | `auth_tenant_id()` selects first profile; no tenant context switch | Partially mitigated with deterministic ordering/active context; explicit multi-tenant switch NOT IMPLEMENTED |

## C. Files changed for this cycle

| File | Change and validation |
|---|---|
| `supabase/migrations/021_rls_active_context.sql` | Active account/tenant/subscription RLS context, assignment read restriction, active operator assignment trigger; covered by subscription database tests |
| `packages/database/src/subscription.test.ts` | Loads migration 021 and verifies active-context assignment behavior; suite passes |
| `apps/web/app/api/stations/[id]/route.ts` | Assignment check for operator station detail |
| `apps/web/app/api/events/[id]/route.ts` | Assignment-scoped event detail response |
| `apps/web/app/api/dashboard/route.ts` | Assignment-scoped response arrays and print KPI copy-unit correction |
| `apps/web/app/api/team/route.ts` | Compensating cleanup for failed assignment/audit provisioning |
| `apps/web/lib/backend/business.ts` | Gallery detail/list assignment scope |
| `docs/BUG_FIX_REPORT.md` | This report |

## D. Retesting results

| Test | Before | After | Status |
|---|---|---|---|
| Active/expired subscription entitlement | Existing suite | Active/expired still pass | PASS |
| Direct authenticated assignment/subscription writes | Existing controls | Migration 021 active-context controls pass | PASS |
| Operational/business regression | 24 existing tests | 24 existing + 5 subscription tests = 29 | PASS |
| Web typecheck | Previously pass | Pass after dashboard/team changes | PASS |
| Web lint | Warnings only | Warnings only | PASS |
| Production build | Previously pass | `pnpm build` passes after latest dashboard/team changes | PASS |
| Anonymous dashboard/API/booth | Redirect/401 | Previously verified | PASS |
| Operator role live API matrix | Not available | Still no safe accounts/staging | BLOCKED |
| Physical heartbeat/print/sync | Not operational | Still blocked | BLOCKED |

## E. Remaining risks and work

1. Implement a reviewed retake model (new capture revision or explicit slot replacement) and add FSM/storage tests.
2. Derive/validate print asset URLs from the confirmed photo server-side; do not trust caller URL input.
3. Build tenant-bound, expiring agent leases, heartbeat transport, cloud job claim/ack, durable queue, and hardware failure reconciliation before enabling `sync-agent`.
4. Make Team provisioning transactional through a server-side provisioning service or a tested compensating workflow with auth/profile cleanup.
5. Provide staging accounts for OWNER/ADMIN/OPERATOR, two tenants, active/expired/disabled states, and assigned/unassigned resources.
6. Fix root `packages/shared` ESLint/Vitest configuration before claiming workspace-wide verification.

## Final status

The confirmed application/API/RLS issues that were safe to fix locally were addressed and the database regression suite remains green. The application is **not fully verified**: P0 hardware/offline issues, retake, trusted print URL derivation, live role matrix, and deployed Supabase behavior remain open or blocked.
