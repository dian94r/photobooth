# PhotoBooth-specific QA Audit

Date: 2026-10-28
Scope: session/camera/gallery/print/station/agent/dashboard/RLS/tenant flows in the current working tree.

## Executive result

The online browser capture and cloud persistence path is implemented and guarded by session FSM/RLS tests. The physical hardware and offline path is **not production-operational**: heartbeat transport, cloud print dispatch/acknowledgement, durable agent queue, and sync are absent or intentionally disabled.

### Verified

- Real browser camera capture via `getUserMedia`, not a web fake image generator: `apps/web/app/booth/[stationId]/page.tsx:169-186,268-285`.
- Session FSM and optimistic transitions: `supabase/migrations/016_operational_mutations.sql:134-158`.
- JPEG upload validation, dimensions, size, tenant/session storage path, and state checks: `apps/web/app/api/sessions/[id]/photos/route.ts:43-118`.
- Confirmed FINAL photo requirement before gallery/print: migration 016 and business migration 018.
- Opaque token expiry/revocation/session binding and signed gallery assets: `apps/web/lib/backend/gallery.ts`, public gallery routes.
- Print request validation, tenant/station/photo relationship and idempotency: `apps/web/lib/backend/print.ts`, migration 016.
- Dashboard KPI queries originate from database queries, not hardcoded numbers; caveat: cloud `PRINTED` is not physical acknowledgement.
- Database suite: **29/29 tests pass** across operations, business, and subscription/RLS.
- Unauthenticated `/booth/[stationId]` redirects to `/login` in browser smoke test.

## Role/subscription test matrix

| Actor/state | Expected | Evidence/result |
|---|---|---|
| Anonymous | No booth/dashboard/API access | Browser dashboard/booth redirect; `/api/events` 401 PASS |
| Admin + active Starter | Basic sessions/gallery, station quota, no team/printer/advanced analytics | Local subscription/RLS tests cover active/feature state; live UI NOT TESTED |
| Admin + active Professional | Up to 5 stations, printer/analytics, no team | Plan catalog and entitlement tests PASS; live UI NOT TESTED |
| Admin + active Business | Team management and unlimited plan fields | API/build verified; live Auth invitation NOT TESTED |
| Admin + expired/disabled account | Preserve history; deny privileged writes | Migration trigger and subscription tests PASS |
| Operator + active assigned station | Session/photo/print on assignment only | DB trigger and API guards PASS in local fixtures; live role test NOT TESTED |
| Operator + unassigned station/session/gallery | 403/404 and no signed asset | API fixes added; live role test NOT TESTED |
| Customer/public token | Token-scoped gallery only | Token/RLS database coverage PASS; live public token NOT TESTED |
| Cross-tenant IDs | No data or signed URL disclosure | Database tests PASS; live API test NOT TESTED |

## Photobooth flow matrix

| Flow | Expected | Result |
|---|---|---|
| Station load | Tenant/resource authorized | Admin path implemented; operator station GET assignment fix identified and applied in current route work |
| Session code | Server-generated, persisted session | `generateSessionCode()` + session POST; database FSM coverage PASS |
| Camera permission denial | No simulated capture; actionable error | Capture rejects without live track; browser denial test NOT TESTED |
| Capture all slots | ORIGINAL uploads and PREVIEW transition | API/FSM tests PASS; physical browser camera E2E NOT TESTED |
| Preview/confirm | FINAL upload, confirmation, gallery | Code/API path present; browser/storage E2E NOT TESTED |
| Retake one selected shot | Replace only selected slot | **FAIL/P1**: UI only abandons/restarts session; no selected-slot retake workflow |
| Reload/recovery | Restore session and persisted photos | Restore code exists; partial asset failure/retry tests NOT TESTED; no retry action found |
| Gallery view/download | Valid non-expired token and confirmed FINAL only | Database/security tests PASS; live storage NOT TESTED |
| Print request | Cloud QUEUED/PENDING_LOCAL_AGENT only | PASS as honest cloud recording; physical dispatch NOT VERIFIED |
| Print retry/cancel | No unsafe cloud mutation without agent acknowledgement | Correctly fail-closed; operationally unavailable |

## Station/agent/print findings

### P0 — Physical workflow is not connected

1. Agent constructs heartbeat but never transmits it: `apps/agent/src/main.ts:64-78`.
2. `sync-agent` always returns `503 AGENT_SYNC_NOT_CONFIGURED`: `supabase/functions/sync-agent/index.ts:13-23`.
3. Local sync manager previously logs/marks acceptance without an HTTP acknowledgement: `apps/agent/src/sync/sync-manager.ts:45-68`.
4. Cloud print queue has no consumer/claim/acknowledgement path. Web response is correctly `PENDING_LOCAL_AGENT`.
5. Agent printer manager uses hardcoded printers and a timed success transition rather than hardware acknowledgement: `apps/agent/src/printer/printer-manager.ts`.
6. Agent camera adapters return canned devices/synthetic paths rather than real hardware capture: `apps/agent/src/camera/*`.

These are classified P0 for production hardware capability, but do not block the online browser capture path.

### P1 — KPI and lifecycle semantics

- Lifetime `physicalPrints` sums `copies` from cloud jobs with `PRINTED` status.
- `printsToday` counts PRINTED jobs, not copies. The two KPI values therefore use different units.
- A cloud `PRINTED` status is not evidence of physical output; analytics documents this caveat, but dashboard wording remains potentially misleading.
- Retry/cancel routes exist but intentionally reject without agent acknowledgement.
- Agent restart recovery cannot reliably restore RAM-only print queue entries from SQLite.

### P2 — Hardware/status limitations

- Device status is derived from station heartbeat, not direct camera/printer telemetry.
- Heartbeat payload status is not hardware-derived.
- QZ Tray can submit local print data, but it is not connected to cloud `print_jobs` status or acknowledgement.
- Station heartbeat endpoint is documented but no web route currently accepts heartbeat updates.

## Security/data findings

### Fixed during this audit cycle

- `021_rls_active_context.sql` now makes authenticated direct table/storage context require an active account, active tenant, valid plan catalog, and active verified subscription.
- Assignment reads are restricted to the operator’s own assignments or admin roles.
- Assignment trigger requires an active `OPERATOR` profile and matching tenant/event/station resources.
- Session detail, print detail/list, event detail, dashboard arrays, station detail, and gallery management received assignment checks/filtering in current code changes.

### Remaining P1/P2 risks

1. **No selected-slot retake** without a schema/FSM design for replacing an immutable original.
2. **Team invitation is not atomic** across Auth invitation, profile, assignment, and audit insertion; failure cleanup requires a compensating workflow.
3. **Caller-provided `image_url` is still accepted by the operational RPC contract.** Web API supplies a signed URL, but a privileged direct caller can submit another URL. The RPC should derive or validate the asset URL from the confirmed photo before production print dispatch.
4. **Multi-tenant membership context remains single-profile/first-row based.** Explicit tenant switching is not implemented.
5. **Live deployed RLS/storage grants and Edge Function gateway settings remain unverified.**

## Actual, mock, and blocked integrations

| Integration | Classification |
|---|---|
| Browser camera | Real API usage in web code; no physical browser permission test completed |
| Cloud storage upload/signing | Real code path; live bucket not tested |
| QZ Tray | Real callable browser adapter; not connected to cloud lifecycle; no local printer test |
| Electron camera adapters | Development stubs/synthetic paths |
| Electron printer manager | Development simulation; no physical acknowledgement |
| `sync-agent` | Intentionally disabled/fail-closed |
| Payment gateway/webhook | Not implemented/NOT TESTED |
| Supabase Auth Admin invitation | Implemented server-side; live invitation NOT TESTED |

## Required next tests

1. Staging role matrix with two tenants, assigned/unassigned stations, active/expired/disabled accounts.
2. Browser camera permission, disconnect, reload/recovery, duplicate upload, and double-confirm tests.
3. Live gallery token expiry/revocation/download against private storage.
4. Staging heartbeat and dashboard freshness test; currently expected to remain blocked until transport exists.
5. Cloud QUEUED → agent claim → hardware acknowledgement lifecycle test before enabling sync.
6. KPI unit decision: jobs versus copies, and rename “physical prints” unless hardware acknowledgement is available.
7. Retake product/DB decision, then add an explicit FSM and regression suite.

## Conclusion

The secure online session/gallery recording path is testable and the database suite passes. The application must not claim reliable offline operation, physical print completion, real agent synchronization, or hardware status accuracy until the P0 agent/print/heartbeat work is implemented and verified on staging hardware.
