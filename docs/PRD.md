# Product Requirements Document (PRD)
## Photobooth Platform & Local Agent v2.0

### 1. Vision & Executive Summary
The Photobooth Platform is a high-availability, multi-tenant enterprise solution engineered for live event photobooths. By decoupling web management and cloud storage from physical hardware execution via an offline-capable Local Agent, the platform delivers zero-downtime event experiences regardless of internet connectivity issues.

### 2. User Personas
1. **Tenant Admin**: Configures brand assets, monitors multiple simultaneous event stations, manages users, and tracks overall asset retention.
2. **Booth Operator**: Runs on-site operations with a simplified, intuitive touch-first UI (countdown, live viewfinder, slot retakes, and print confirmation).
3. **Event Guest (End User)**: Interacts with the booth, receives physical prints, scans non-sequential QR codes to access high-res digital galleries, and downloads photos before token expiration.

### 3. Core Requirements
- **Hardware Agnostic**: Supports WebRTC built-in cameras, USB webcams, and tethered DSLRs/mirrorless cameras via Local Agent.
- **Physical Dye-Sub Print Spooler**: Idempotent print queue with automatic retry, printer error detection (paper out, jam), and tracked reprints.
- **Dynamic Template Engine**: Custom SVG/Sharp compositor supporting background layers, multiple photo slots, event branding, dynamic variables (`{{event_name}}`, `{{date}}`), and unique QR codes.
- **Secure Expiring Galleries**: Access tokens are randomized, non-sequential strings with configurable TTL (e.g. 7 days). Expired tokens immediately return an expiration view and block asset downloads.
- **Offline First & Auto-Sync**: In the event of network disruption, sessions and prints execute uninterrupted. Local SQLite transactions automatically synchronize with Supabase upon reconnection.
