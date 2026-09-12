# API Specification & Reference
## Photobooth Platform v2.0

### Authentication
All dashboard and management endpoints require a valid Supabase JWT bearer token:
`Authorization: Bearer <token>`

### Core Endpoints

#### Events
- `GET /api/events`: List events for authenticated tenant.
- `POST /api/events`: Create a new event with custom retention policy.

#### Stations & Heartbeat
- `GET /api/stations`: List active stations and last heartbeat timestamps.
- `POST /api/stations/heartbeat`: Receives Agent health ping (`camera_status`, `printer_status`).

#### Sessions
- `GET /api/sessions`: List sessions for active event.
- `POST /api/sessions`: Start new session with unique code.
- `POST /api/sessions/:id/reprint`: Trigger idempotent reprint with reason logging.

#### Public Gallery
- `GET /api/gallery/:token`: Validate token, ensure unexpired status, increment access count, and return public photos.
