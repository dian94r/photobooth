# System Architecture & Technical Specifications
## Photobooth Platform v2.0

### 1. High-Level Topology
```
                  ┌─────────────────────────────────────────┐
                  │            SUPABASE CLOUD               │
                  │  • PostgreSQL + RLS                     │
                  │  • Storage Buckets                      │
                  │  • Edge Functions                       │
                  │  • Realtime WebSocket Channels          │
                  └───────────────▲─────────────────────────┘
                                  │
               ┌──────────────────┴──────────────────┐
               │                                     │
    ┌──────────▼──────────┐               ┌──────────▼──────────┐
    │     WEB APP         │               │     LOCAL AGENT     │
    │  (Next.js 14 / UI)  │               │ (Electron / Node.js)│
    │  • Admin Dashboard  │◄─────────────►│  • Camera Manager   │
    │  • Booth Touch UI   │    IPC / WS   │  • Printer Manager  │
    │  • Digital Gallery  │               │  • SQLite Storage   │
    └─────────────────────┘               │  • Offline Sync     │
                                          └──────┬───────┬──────┘
                                                 │       │
                                         ┌───────▼─┐   ┌─▼────────┐
                                         │ Camera  │   │ Printer  │
                                         │(Web/DSLR│   │ (Dye-Sub)│
                                         └─────────┘   └──────────┘
```

### 2. Local Hardware Agent Subsystems
- **Camera Manager**: Provides unified control for WebRTC MediaDevices, USB webcams, smartphone streams, and gphoto2/EDSDK tethered DSLRs.
- **Printer Manager**: Integrates directly with OS printing services (CUPS on macOS/Linux, Windows Spooler on Windows) with paper-out and jamming detection.
- **SQLite Engine**: Maintains local offline journals (`local_sessions`, `local_photos`, `local_print_jobs`).
- **Sync Engine**: Transmits offline batches to Supabase via exponential backoff.
