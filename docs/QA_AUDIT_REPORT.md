# PhotoBoothPro QA Audit Report

Date: 2026-10-28
Scope: current working tree, local Next.js development server, PGlite database suites, static source audit, and unauthenticated browser smoke tests.

## Executive summary

The audit identified the public landing/auth surface, dashboard/business surface, booth/gallery flow, API routes, Supabase migrations/RPCs, and Electron agent modules. The local production build and web typecheck pass. The database suites pass **29/29 tests** after the authorization fixes.

The application is **not ready for a full-release/production QA sign-off** because live Supabase, authenticated role-matrix browser tests, payment provider, hardware, offline agent, and API end-to-end tests were not available. Root workspace lint/test also remain blocked by missing shared-package tooling.

### Baseline and retest results

| Check | Result | Evidence |
|---|---|---|
| Web TypeScript | PASS | `pnpm exec tsc --noEmit --pretty false` in `apps/web` |
| Web lint | PASS with existing warnings | `pnpm --filter @photobooth/web lint`; image/font warnings only |
| Production build | PASS | `pnpm build`; Next generated 41 routes |
| Database/RLS suites | PASS | `pnpm --filter @photobooth/database test`: 3 files, 29 tests |
| Root lint | BLOCKED | `packages/shared` has no ESLint configuration |
| Root test | BLOCKED | `packages/shared`: `vitest: command not found` |
| Browser public landing | PASS with fixes | localhost:3000, desktop/mobile navigation, no console errors after favicon fix |
| Unauthenticated dashboard/API | PASS | `/dashboard` redirects to `/login`; `/api/events` returns 401 |
| Authenticated role matrix | NOT TESTED | No safe test accounts/session fixtures available |
| Live Supabase/storage | NOT TESTED | No deployed staging verification performed |
| Camera/printer/QZ/offline agent | NOT TESTED/BLOCKED | Hardware and durable agent path unavailable; sync endpoint is intentionally disabled |

## Feature coverage matrix

| Module | Features identified | Automated/live coverage | Status |
|---|---|---|---|
| Landing/navigation | Navbar, anchors, hero CTAs, pricing toggle, FAQ, footer | Browser desktop/mobile smoke; source audit | PARTIAL |
| Auth | Login, Google OAuth, register, callback, redirect protection | Unauthenticated redirects; no valid credential flow | PARTIAL/BLOCKED |
| Dashboard | KPIs, active event, stations, sessions, print queue, alerts | Source + build; no authenticated live data | PARTIAL |
| Events | List, search/filter, detail, create/update/delete | RPC/database coverage; no browser CRUD | PARTIAL |
| Stations/devices | List, CRUD, status/heartbeat presentation, quota | Database quota/RLS coverage; heartbeat endpoint missing | PARTIAL/FAIL |
| Sessions/booth | FSM, capture, upload, preview, confirm, gallery, print request | Database FSM tests; browser unauthenticated only; hardware unavailable | PARTIAL/BLOCKED |
| Photos/storage | JPEG validation, signed URLs, token gallery/download | Database/storage policy tests; no live bucket | PARTIAL |
| Print queue | Create/reprint/idempotency/status, retry/cancel safeguards | Database tests; no physical print acknowledgement | PARTIAL |
| Galleries/QR | Issue, regenerate, revoke, expiry, download | Database tests; no live token flow | PARTIAL |
| Packages/customers/orders | CRUD, snapshots, manual payment/status transitions | Business database tests; no authenticated UI CRUD | PARTIAL |
| Analytics/audit/notifications | Filters, pagination, metrics, recipient isolation | Database business tests; no authenticated UI/API matrix | PARTIAL |
| Subscription/entitlements | Plan catalog, lifecycle states, expiry, staging helper, feature resolver | 5 subscription tests + build; no live staging | PARTIAL |
| Team Management | Invite, operator status, assignment API/UI | Type/build/source; no Supabase Auth admin integration test | PARTIAL |
| Electron agent | SQLite, camera, printer, queue, sync | Static audit only; current offline sync disabled | BLOCKED |

## Test cases executed

| ID | Scenario | Expected | Actual | Status |
|---|---|---|---|---|
| QA-AUTH-001 | Open `/dashboard` without session | Redirect to `/login` | Redirected | PASS |
| QA-API-001 | Open `/api/events` without session | 401 | 401 Unauthorized | PASS |
| QA-UI-001 | Public landing desktop load | Render without console error | Loaded; favicon initially failed before fix | FIXED/PASS |
| QA-UI-002 | Mobile navbar open/close | Menu exposes navigation and accessible state | `Buka menu`/`Tutup menu` observed | PASS |
| QA-UI-003 | Footer privacy/terms links | No broken route | Routes added and build-listed | FIXED/PASS |
| QA-DB-001 | Active subscription entitlement | Effective plan/features returned | Passed in subscription suite | PASS |
| QA-DB-002 | Expired subscription mutation | Protected write denied | Passed | PASS |
| QA-DB-003 | Direct authenticated subscription/assignment write | Denied | Passed | PASS |
| QA-DB-004 | Guarded operational mutation with active subscription | Allowed when assigned | Passed | PASS |
| QA-DB-005 | Guarded operational mutation after expiry | Denied | Passed | PASS |
| QA-DB-006 | Operational/business regression suite | Existing invariants preserved | 24/24 existing tests pass | PASS |
| QA-BUILD-001 | Production build | Build succeeds | Succeeds | PASS |
| QA-TOOL-001 | Root lint/test | All workspaces pass | Blocked by shared package configuration/dependency | BLOCKED |

## Defects found and addressed

| Bug ID | Severity | Finding | Fix |
|---|---|---|---|
| QA-UI-001 | P2 | Missing `/favicon.ico` caused browser console 404 | Added `apps/web/app/icon.svg` |
| QA-UI-002 | P1 | Dialog lacked dialog semantics and Escape handling | Added `role=dialog`, `aria-modal`, labels, Escape close |
| QA-UI-003 | P1 | Footer linked to missing `/privacy` and `/terms` | Added both routes |
| QA-UI-004 | P2 | FAQ state was not exposed to assistive technology | Added button type, expanded/controls, region ID |
| QA-UI-005 | P2 | Toast close icon had no accessible name | Added `aria-label` and explicit button type |
| QA-UI-006 | P2 | Shared Button could implicitly submit forms | Defaulted Button type to `button` |
| QA-API-001 | P1 | Operator could read/update unassigned session detail | Added assignment checks to detail GET/PATCH |
| QA-API-002 | P1 | Operator could read unassigned print jobs/signed photos | Added assignment filtering/checks |
| QA-API-003 | P1 | Operator could use Business-only Team API | Restricted team endpoints to owner/admin |
| QA-API-004 | P2 | Authorization failures could become HTTP 500 | Normalized resolver failures to 403 |
| QA-API-005 | P2 | Raw database messages could leak internals | Sanitized `checkDb` client messages |
| QA-AUTH-001 | P1 | OAuth callback accepted external `next` redirect | Added internal-path validation |
| QA-AUTH-002 | P1 | New OAuth users were auto-bound to seeded Quincy Studio | Removed unsafe hardcoded tenant provisioning; unprovisioned users fail closed |
| QA-DB-001 | P1 | Database mutation boundary did not enforce active entitlement/assignment | Added migration 020 trigger/RPC boundary and regression coverage |

## Remaining defects and blockers

### P1

1. **Dashboard operator response still needs full assignment-aware aggregation.** Arrays are filtered, but some aggregate queries are still tenant-wide. A live operator-role test is required before declaring dashboard isolation complete.
2. **Team invitation is not fully transactional.** Supabase Auth invitation, profile, assignment, and audit operations can partially fail. A server-side provisioning workflow or compensating cleanup test is needed.
3. **No deployed payment/subscription webhook flow.** Database testing is available, but production activation still requires a trusted provider/manual approval service.
4. **Offline agent is not operational.** `sync-agent` is intentionally fail-closed until tenant-bound expiring leases and acknowledgements exist.

### P2

1. `/api/stations/heartbeat` is documented but not implemented.
2. API docs claim bearer-token support while the web routes currently use Supabase SSR cookies.
3. Operator assignment UI does not yet provide event/station selectors.
4. Templates/frames/branding/settings routes are declared in navigation metadata but not implemented/enabled.
5. Root lint/test are blocked by `packages/shared` configuration/dependencies.
6. Browser E2E, authenticated CRUD, role matrix, live storage, concurrent live quota tests, and responsive full-page checks remain unexecuted.

## Security test limitations

No production data was modified, no real payment was sent, no real email invitation was completed, and no secret values were printed. Cross-tenant and role tests were run only in local PGlite fixtures. Live RLS/storage grants, deployed Edge Function configuration, and Supabase Auth admin behavior require a non-production staging project.

## Readiness conclusion

The local application is buildable and its current database suites pass. The audit does **not** qualify the application as fully end-to-end tested or production-ready. The next highest-value test is a staging role matrix with two tenants and at least one assigned/unassigned operator, followed by transactional Team provisioning and dashboard aggregation verification.
