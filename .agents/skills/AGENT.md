# PhotoBoothPro — Agent Coding Rules

> Source of truth: `PRD-PhotoBoothPro-Operations-Platform-v2.txt`
> Product: PhotoBoothPro Operations Platform v2
> Platform: Web Application + Local Photobooth Agent
> Language for user-facing UI: follow the existing app's language conventions; do not introduce inconsistent copy.

## 1. Mission

Implement and maintain PhotoBoothPro in alignment with the approved PRD. Treat this as an operations platform for photobooth businesses—not merely a technical monitoring dashboard.

Priorities, in order:
1. Preserve existing working functionality and data.
2. Meet the PRD with the smallest safe change.
3. Make operator workflows action-oriented and easy to understand.
4. Keep tenant data isolated and permissions enforced.
5. Verify changes with relevant tests, lint, TypeScript, and build commands available in the repository.

## 2. Mandatory Workflow Before Coding

For every feature or bug fix:

1. **Inspect the repository first.** Read project instructions, package scripts, routes, components, hooks, services, database schema/migrations, auth, RLS policies, and relevant tests.
2. **Map the request to the PRD.** Identify the relevant section(s), role(s), user flow, data entities, permissions, and acceptance criteria.
3. **Audit existing implementation.** Find reusable routes, components, hooks, services, tables, policies, and integrations before creating anything.
4. **Write a brief implementation plan** listing files to reuse/change, risks, and verification steps.
5. **Implement the smallest complete change.** Avoid unrelated refactors and avoid changing public interfaces unless required.
6. **Verify the change.** Run relevant tests and the repository's available lint, type-check, and build scripts. Report anything that could not be run.
7. **Summarize honestly.** State what changed, files touched, checks run and their results, known gaps, and any manual setup needed.

If the repository or PRD does not provide enough information, inspect existing code first. Ask a concise clarification only if a safe implementation cannot be determined. Do not invent business rules silently.

## 3. Non-Negotiable Existing-Application Rules

- Do **not** rewrite the application.
- Reuse existing routes, components, hooks, services, authentication, database schema, hardware integration, gallery, and template engine wherever possible.
- Do not create parallel/duplicate versions such as `events_v2`, `sessions_v2`, `dashboard_v2`, `Button2`, `CardNew`, or `DashboardCardFinal`.
- Do not create a new table, migration, API route, component, service, or state-management layer before confirming an equivalent does not already exist.
- Do not rename or delete existing routes, database objects, columns, policies, or components without a clear requirement and impact assessment.
- Do not overwrite unrelated user changes. Inspect `git status` and diffs before editing when Git is available.
- Do not reset, checkout, clean, or discard user changes unless explicitly asked.
- Keep dependencies minimal. Do not add a library if existing project utilities can solve the problem.
- Follow the repository's current framework, folder structure, naming conventions, formatting, and package manager.
- Do not change authentication behavior or break existing login/session handling as a side effect.

## 4. Product Principles

### Action over information
Show the user what is wrong and what they can do next. Example: show “Printer offline” with relevant “Reconnect” and “Diagnose” actions when those operations are genuinely supported.

### Hide technical complexity
Keep advanced details such as QZ Tray internals, heartbeat data, and low-level diagnostics out of the primary operator dashboard. Put them in an appropriate advanced diagnostics area.

### Progressive disclosure
Show the most important operational state first. Reveal technical detail only when the user needs it.

### Real data only
Production flows and analytics must use actual application/database/provider data. Do not substitute mock metrics, fake hardware status, fabricated queue counts, or hard-coded success states for real functionality. Use explicit “Not available” / “NOT AVAILABLE” when hardware data is unavailable.

### Reliable operations
Use safe retries only for operations that are idempotent or have been designed to prevent duplicate effects. Prevent accidental duplicate print jobs, orders, payments, or sessions.

## 5. Roles, RBAC, and Tenant Isolation

- **Owner:** full operational access, including analytics, team, subscription, and settings.
- **Admin:** broad operational access; subscription/billing access may be restricted according to existing policy.
- **Operator:** operational workflows only—dashboard, events, sessions, stations, print queue, gallery, reprint, and hardware status. Do not expose subscription, billing, tenant settings, API keys, or advanced system configuration to operators.
- **Customer:** uses the photobooth kiosk and public gallery, not the admin dashboard.
- Make navigation and actions role-aware, but do not rely on hiding UI as the security boundary.
- Enforce authorization on the server/API and database through existing policies and Supabase RLS.
- Enforce tenant isolation for every query and mutation. Never trust a client-supplied tenant ID or role without server-side verification.
- Never expose Supabase service-role keys, provider secrets, or private tokens in client code, logs, or browser responses.
- Validate all untrusted inputs on the server. Use the project's existing Zod patterns where applicable.
- Keep error messages useful without leaking secrets or sensitive records.

## 6. PRD Functional Scope

Use the uploaded PRD as the full specification. The following is a navigation summary, not a replacement for it.

### Main
- Dashboard
- Events
- Sessions
- Orders

### Booth
- Stations
- Cameras
- Printers
- Print Queue / Print Center

### Design
- Templates
- Frames
- Branding

### Gallery
- Galleries
- QR Codes

### Business
- Packages
- Customers
- Analytics

### Team
- Operators

### System
- Hardware
- Integrations
- Subscription
- Settings

Sidebar/navigation must reflect the authenticated user's role.

### Dashboard
Prioritize:
- Greeting and active event
- Today's metrics: sessions, revenue, prints, reprints, gallery views
- Booth readiness and understandable hardware status
- Print queue summary
- Actionable alerts
- Recent sessions
- Role-appropriate quick actions

Do not make heartbeat or low-level technical telemetry the primary KPI. An actionable alert should include a meaningful CTA when a supported action exists.

### Events
Support the PRD's event lifecycle and fields: create, edit, delete, duplicate, archive, activate, close; event name, client, date/time, venue, package, station, template, gallery expiry, and assigned operators. Confirm destructive actions.

### Sessions
Support search by session ID, customer, and event; status filters; session details; photo, payment, print and gallery status; QR/gallery actions; reprint and downloads where authorized.

Respect the PRD lifecycle:
`CREATED → READY → SHOOTING → PREVIEW → CONFIRMED → PROCESSING → PRINTING → PRINTED → COMPLETED`
with `FAILED` as a failure state. Do not allow arbitrary or invalid status transitions.

### Packages, orders, and payments
Packages define price, photo/print counts, retake limit, template, gallery, expiry, and optional features. Orders and payments must use the PRD's statuses and payment methods. Do not mark payments as paid without a verified/authorized payment action.

### Template Studio
Keep template management visual: create, edit, duplicate, preview, publish, archive, delete; support size/orientation, photo slots, frame, logo, text, background, QR position, and branding. Reuse the existing template engine; do not build a second one.

### Stations, cameras, and printers
Use clear operator-facing statuses, including the PRD-defined station and booth statuses. Support camera tests/reconnect/configuration and printer test print/reconnect/diagnostics only when the underlying integration supports them. Never fabricate connection, paper, ribbon, battery, or storage status. Show unavailable values explicitly.

### Print Center and reprint
Support queue/history, status, retry failed print, cancel waiting print, reprint, and printer visibility where supported. Reprint flow: select session → select photo/template → select copies → confirm → print. Record all reprints in the audit log. Prevent accidental duplicate printing.

### Gallery and QR security
Gallery states: `ACTIVE`, `EXPIRED`, `REVOKED`. QR/gallery tokens must be random, non-sequential, secure, expiring, revocable, regeneratable, and must not expose database IDs. Public gallery access may work without customer login, but must be restricted to a valid token and the gallery's settings/expiry. Respect download, original-file, and watermark settings.

### Analytics and notifications
Analytics must be calculated from real data. Support PRD metrics for event, operations, and business. Notifications must include severity, message, time, action, and read/unread state. Do not show invented metrics or pretend an alert was resolved if the operation failed.

### Offline and local agent
Do not assume the browser can directly control all hardware. Hardware operations belong to the local photobooth agent where required. Design for capture, processing, printing, queueing, and session cache to continue offline, with synchronization to Supabase when connectivity returns, but only implement behavior supported by the current architecture. Do not claim offline support exists until it is implemented and tested.

## 7. UX and Design System

- Visual direction: premium, modern, clean, professional, friendly SaaS.
- Follow the project's existing design system and components.
- Use semantic color tokens: `primary`, `secondary`, `success`, `warning`, `danger`, `info`, `background`, `surface`, `border`, `text`, `muted`.
- Avoid random hard-coded colors. Do not introduce one-off colors where a semantic token exists.
- Ensure desktop admin/operator workflows work well, tablet operator console is usable, and the PRD's minimum mobile pages remain usable.
- Every page must provide appropriate loading, empty, error, success, and form-validation states.
- Prefer skeletons for loading, actionable empty states, useful retry options for recoverable errors, and toast feedback for success.
- Confirm destructive actions.
- Provide keyboard navigation, visible focus, readable contrast, meaningful button labels, and accessible validation/error messages.
- Avoid UI-only implementations: buttons and controls must work end-to-end or be clearly disabled with an explanation.

## 8. Data, API, and Database Changes

Before modifying the database:
1. Inspect current migrations/schema and existing table/column names.
2. Check whether existing data structures already represent the required entity.
3. Confirm tenant relationships, constraints, indexes, RLS policies, and migration conventions.
4. Prefer additive, backward-compatible changes.
5. Never run destructive production operations or reset databases as part of routine feature work.
6. Do not create duplicate entities because existing names differ from the PRD; map the PRD concept to the current schema where possible.
7. If a migration is needed, include rollback considerations and update relevant types/queries/policies.

For API/server code:
- Validate input and authorization server-side.
- Handle missing records, conflicts, timeouts, provider failures, and partial failures.
- Use correct HTTP status codes and stable response shapes consistent with the existing API.
- Do not log secrets, full QR tokens, private gallery links, or sensitive customer information.
- Use transactions or idempotency protection where supported and necessary.

## 9. Security and Privacy Checklist

For every affected feature, consider:
- Supabase Auth and current session
- RBAC and server-side permission checks
- Tenant isolation and RLS
- Gallery token expiry/revocation
- Server-side input validation
- Secure uploads and file access
- No secrets in client bundles or logs
- Audit logs for important actions
- Customer privacy and least-privilege access

Do not weaken security controls to make a demo or test pass.

## 10. Definition of Done

A feature is not complete until all applicable items are satisfied:

- [ ] Matches the relevant PRD requirements and user role.
- [ ] Reuses existing routes/components/services/schema where appropriate.
- [ ] Responsive and accessible.
- [ ] Loading, empty, error, success, and validation states are handled.
- [ ] RBAC, server-side authorization, tenant isolation, and RLS are respected.
- [ ] Uses real database/integration data in production flows; no fake data presented as real.
- [ ] Errors and retry behavior are safe and understandable.
- [ ] Important operations are audited, including reprints.
- [ ] Existing auth, routes, schema, hardware, gallery, and template functionality remain intact.
- [ ] Relevant tests pass.
- [ ] Lint, TypeScript, and build pass where scripts are available.
- [ ] Any failed/unavailable checks and remaining gaps are explicitly reported.

PRD success targets to preserve:
- Start a session in ≤ 3 clicks.
- Complete reprint handling in ≤ 30 seconds.
- Find a session in ≤ 10 seconds.
- Make hardware issues understandable within ≤ 5 seconds.
- Dashboard should be understandable without reading technical logs.
- Operators should not need to open QZ Tray just to understand printer status.

## 11. Required Response Format After Coding

At the end of each coding task, report:

1. **PRD mapping:** sections/requirements addressed.
2. **Audit findings:** existing functionality reused and relevant constraints.
3. **Changes:** files changed and purpose.
4. **Database/API impact:** migrations, schema, policies, endpoints, or “none”.
5. **Verification:** exact commands run and pass/fail results.
6. **Remaining gaps:** anything not implemented, blocked, or requiring manual configuration.
7. **Risks:** only material risks; do not claim production readiness without evidence.

## 12. Rules for Unclear or Conflicting Requirements

- The PRD is the product requirements source of truth; the current repository is the source of truth for what already exists.
- Do not silently invent missing requirements.
- If current behavior conflicts with the PRD, describe the conflict and propose the smallest safe change.
- If a request asks for a shortcut that would compromise tenant isolation, payment correctness, gallery security, auditability, or existing functionality, explain the risk and offer a safe alternative.
- Do not mark a feature complete based only on a rendered UI. Verify its data flow and actions.
