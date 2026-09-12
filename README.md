# Photobooth Management Platform & Local Agent
**Architecture & Technology Blueprint v2.0**

A high-performance, multi-tenant photobooth platform built with **Next.js 14**, **Supabase Cloud**, and an offline-first **Electron / Node.js Local Agent**.

---

## 🏗 Monorepo Architecture

```
photobooth-platform/
├── apps/
│   ├── web/                           # Next.js 14 Web App (App Router, Tailwind, Zustand)
│   │   ├── app/                       # Auth, Dashboard, Booth Touch UI, Digital Gallery, APIs
│   │   ├── components/                # Modular UI components
│   │   ├── stores/                    # Zustand state machines
│   │   └── lib/                       # Supabase client, server, and image compositor
│   │
│   └── agent/                         # Electron + Node.js Local Hardware Agent
│       ├── src/camera/                # WebRTC, Smartphone & DSLR gphoto2 adapters
│       ├── src/printer/               # Idempotent dye-sub print queue & status manager
│       ├── src/sync/                  # Offline SQLite-to-Supabase synchronization
│       └── src/database/              # Local SQLite journal & migrations
│
├── packages/
│   ├── database/                      # Supabase TypeScript schema definitions
│   ├── shared/                        # Enums, constants, session states, ID generators
│   ├── validation/                    # Zod validation schemas
│   ├── template-engine/               # Dynamic variable interpolator & SVG renderer
│   └── image-processing/              # Composition, thumbnailing, and QR code generator
│
├── supabase/
│   ├── migrations/                    # 14 SQL migrations (001 to 014) with RLS
│   ├── functions/                     # Supabase Edge Functions (token, cleanup, print, sync)
│   └── seed.sql                       # Complete realistic multi-tenant seed data
│
└── docs/                              # Technical Specifications (PRD, BRD, FSD, ARCHITECTURE, DATABASE, API)
```

---

## 🚀 Key Features

1. **Deterministic Session State Machine**:
   - `CREATED` &rarr; `READY` &rarr; `SHOOTING` &rarr; `PREVIEW` &rarr; `CONFIRMED` &rarr; `PROCESSING` &rarr; `PRINTING` &rarr; `COMPLETED`.
2. **Local Hardware Agent**:
   - Manages DSLR/mirrorless tethering, camera discovery, and native dye-sub printers (DNP DS620, Fujifilm ASK-300).
   - Monitors printer status (`READY`, `PAPER_OUT`, `ERROR`) and physical print spooling.
3. **True Offline Mode & Auto-Recovery**:
   - Captures and prints continue uninterrupted even if the internet drops.
   - Upon reconnection, `SyncManager` automatically uploads assets and transactions to Supabase.
4. **Dynamic SVG & Template Engine**:
   - Supports background layers, multiple photo slots, logos, text variables (`{{event_name}}`, `{{date}}`, `{{session_code}}`), and QR code placement.
5. **Secure Expiring Digital Galleries**:
   - Public links use randomized, cryptographically secure non-sequential tokens (`/gallery/[token]`).
   - Tokens enforce retention expiration (e.g. 7 days). Expired tokens render an expiration view and reject download requests.
6. **Enterprise Multi-Tenancy & Audit Trail**:
   - PostgreSQL Row Level Security (RLS) protects tenant data.
   - Every reprint, capture, and system event is immutably recorded in `audit_logs`.

---

## 💻 Getting Started

### Prerequisites
- Node.js >= 18.0.0
- pnpm >= 8.0.0
- (Optional) Supabase CLI

### Installation
```bash
# Clone the repository
git clone https://github.com/your-org/photobooth-platform.git
cd photobooth-platform

# Install monorepo dependencies
pnpm install

# Copy environment variables
cp .env.example .env.local

# Run development servers
pnpm dev
```

### Live Interactive Preview
To preview and test the complete platform right now in your local environment:
```bash
ruby server.rb
# Open http://localhost:8080 in your browser
```
