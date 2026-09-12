# Functional Specification Document (FSD)
## Photobooth Platform v2.0

### 1. Session State Machine
The session lifecycle adheres to a deterministic finite state machine (FSM):

```
CREATED
   │
   ▼
 READY ◄──────────────────┐
   │                      │
   ▼                      │
SHOOTING ──(Retake)───────┤
   │                      │
   ▼                      │
PREVIEW ───(Retake All)───┘
   │
   ▼ (User Confirms)
CONFIRMED
   │
   ▼
PROCESSING ──(Error)──► FAILED ──(Retry)──► PROCESSING
   │
   ▼
PRINTING ────(Error)──► FAILED ──(Retry)──► PRINTING
   │
   ▼
PRINTED
   │
   ▼
COMPLETED
```

### 2. State Invariants & Rules
1. **Original Immutability**: RAW/Original captures are saved immediately to local disk with unique epoch-stamped filenames and cannot be mutated or overwritten by filters.
2. **Print Idempotency**: Every print dispatch requires an `idempotency_key` constructed from `session_id + timestamp/hash`. Submitting the same key twice will not result in physical duplicate prints.
3. **Audit Trail**: Every reprint requires an operator reason and is permanently recorded in `audit_logs`.
4. **Heartbeat Failover**: If a station misses heartbeats for longer than 15 seconds, the server marks the station state as `OFFLINE`.
