# Database Design & RLS Policies
## Photobooth Platform v2.0

### 1. Entity-Relationship Overview
```
TENANTS (1)
  ├── (N) PROFILES / USERS
  ├── (N) EVENTS (1)
  │         └── (N) STATIONS (1)
  │                   ├── (1) CAMERA DEVICE
  │                   └── (1) PRINTER DEVICE
  ├── (N) TEMPLATES (1)
  │         └── (N) TEMPLATE_ELEMENTS
  └── (N) SESSIONS (1)
            ├── (N) PHOTOS (ORIGINAL, PROCESSED, FINAL, THUMBNAIL)
            ├── (N) PRINT_JOBS (Idempotent)
            └── (1) PUBLIC_TOKENS (Secure Expiring Gallery)
```

### 2. Multi-Tenant Row Level Security (RLS)
- Every table includes a `tenant_id` foreign key.
- RLS policy `tenant_isolation_*` checks `id = auth_tenant_id()` or `tenant_id = auth_tenant_id()`.
- Public anonymous users only have read permissions on `public_tokens` where `is_revoked = false AND expires_at > now()`, which in turn grants select permissions to `FINAL` photo assets for that specific session.
