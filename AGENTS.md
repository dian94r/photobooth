# AGENTS.md — Photobooth Platform v2.0

## Project Overview
Enterprise photobooth management platform built with Next.js 14, Supabase, and an offline-first Electron agent. Monorepo managed with pnpm workspaces + Turbo.

## Repository Structure
```
photobooth-webapp/
├── apps/
│   ├── web/          # Next.js 14 web app (App Router, Tailwind, Zustand)
│   └── agent/        # Electron + Node.js Local Hardware Agent
├── packages/
│   ├── database/     # Supabase TypeScript schema definitions
│   ├── shared/       # Enums, constants, types, utilities
│   ├── validation/   # Zod validation schemas
│   ├── template-engine/
│   └── image-processing/
├── supabase/
│   ├── migrations/    # 15 SQL migrations with RLS
│   ├── functions/     # Edge Functions (token, cleanup, print, sync)
│   └── seed.sql
└── docs/
```

## Build & Development Commands
Run from the repo root unless otherwise noted.

| Command | Description |
|---------|-------------|
| `pnpm install` | Install all dependencies (root + workspaces) |
| `pnpm dev` | Start all dev servers (web + agent) via Turbo |
| `cd apps/web && pnpm dev` | Start only the web app on http://localhost:3000 |
| `pnpm build` | Build all packages and apps |
| `cd apps/web && pnpm build` | Build only the web app |
| `pnpm lint` | Lint all packages |
| `cd apps/web && pnpm lint` | Lint the web app (next lint) |
| `cd apps/web && npx tsc --noEmit` | TypeScript type-check the web app |

## Conventions

### Code Style
- **Framework:** Next.js 14 App Router
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS with CSS variables for semantic colors
- **State:** Zustand for client state, React Server Components for data fetching
- **Validation:** Zod schemas in `@photobooth/validation`
- **Icons:** lucide-react

### Architecture Principles (from PRD)
1. **Action over Information** — Always show actionable CTAs (e.g., "Reconnect", "Diagnose")
2. **Hide Technical Complexity** — Technical details in Settings → Hardware → Advanced, not on dashboard
3. **Progressive Disclosure** — Show critical ops info first, details on demand
4. **No Rewrites** — Reuse existing routes, components, hooks, services, DB schema
5. **No Dummy Data** — Production flows must use real data from the database
6. **RBAC** — Role-based access control; sidebar/navigation must be role-aware

### Database
- Supabase Postgres with Row Level Security (RLS) on all tables
- All tables include `tenant_id` for multi-tenant isolation
- `auth_tenant_id()` helper function used in RLS policies
- Demo tenant UUID: `11111111-1111-1111-1111-111111111111` (used in seeded data)
- Event UUID: `44444444-4444-4444-4444-444444444444`
- Station UUID: `66666666-6666-6666-6666-666666666666`

### Role System
- `PLATFORM_OWNER` — Full access
- `TENANT_ADMIN` — Full access, restricted billing
- `OPERATOR` — Dashboard, Events, Sessions, Stations, Print Queue, Gallery, Reprint, Hardware Status
- `USER` — Self-registered customers (no admin access)

### Import Aliases
- `@photobooth/shared` → `packages/shared/src`
- `@photobooth/validation` → `packages/validation/src`
- `@photobooth/database` → `packages/database/src`
- `@photobooth/template-engine` → `packages/template-engine/src`
- `@photobooth/image-processing` → `packages/image-processing/src`
- `@/` → `apps/web/` (web app only)

## Testing
No formal test suite exists yet. When adding tests, use the framework already configured (Turbo `test` pipeline → Vitest).

## Definition of Done (per PRD §45)
- [ ] UI is responsive
- [ ] Loading/empty/error states present
- [ ] RBAC/permissions applied
- [ ] Supabase RLS enforced
- [ ] No dummy data for production flows
- [ ] Data comes from database
- [ ] Forms have validation (Zod)
- [ ] Error handling present
- [ ] Audit log for critical actions
- [ ] Existing authentication not broken
- [ ] Existing routes not broken
- [ ] Existing DB schema not broken
- [ ] `pnpm build` succeeds
- [ ] `pnpm lint` succeeds
- [ ] `tsc --noEmit` succeeds
