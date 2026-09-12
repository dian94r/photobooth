-- supabase/seed.sql
-- Photobooth Platform Initial Seed Data

-- 1. Tenant
INSERT INTO tenants (id, name, slug, logo_url, is_active, retention_days, plan_tier)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Luminary Studio Experience',
  'luminary-studio',
  'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=150',
  TRUE,
  7,
  'ENTERPRISE'
) ON CONFLICT DO NOTHING;

-- 2. User Profiles
INSERT INTO profiles (id, tenant_id, user_id, email, full_name, role)
VALUES
(
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'admin@luminarystudio.io',
  'Alex Vance (Tenant Admin)',
  'TENANT_ADMIN'
),
(
  '33333333-3333-3333-3333-333333333333',
  '11111111-1111-1111-1111-111111111111',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  'operator@luminarystudio.io',
  'Sam Rivera (Booth Operator)',
  'OPERATOR'
) ON CONFLICT DO NOTHING;

-- 3. Event
INSERT INTO events (id, tenant_id, name, code, description, start_date, end_date, is_active, retention_days)
VALUES (
  '44444444-4444-4444-4444-444444444444',
  '11111111-1111-1111-1111-111111111111',
  'Tech Innovation Gala 2026',
  'TECHGALA26',
  'Annual Gala and Awards Night for tech pioneers',
  NOW() - INTERVAL '1 day',
  NOW() + INTERVAL '3 days',
  TRUE,
  7
) ON CONFLICT DO NOTHING;

-- 4. Devices
INSERT INTO devices (id, tenant_id, device_type, name, model, serial_number, status, capabilities)
VALUES
(
  '55555555-5555-5555-5555-555555555551',
  '11111111-1111-1111-1111-111111111111',
  'CAMERA',
  'Canon EOS R6 Mark II',
  'EOS R6m2',
  'CN-889901-X',
  'ONLINE',
  '{"resolution": "4K", "fps": 60, "tethered": true, "driver": "gphoto2"}'::JSONB
),
(
  '55555555-5555-5555-5555-555555555552',
  '11111111-1111-1111-1111-111111111111',
  'PRINTER',
  'DNP DS620 Dye-Sublimation Printer',
  'DS620',
  'DNP-443322-P',
  'READY',
  '{"sizes": ["4x6", "2x6", "6x8"], "speed_sec": 8.4, "paper_remaining": 380}'::JSONB
) ON CONFLICT DO NOTHING;

-- 5. Station
INSERT INTO stations (id, tenant_id, event_id, name, status, agent_id, camera_id, printer_id, agent_version, last_seen_at)
VALUES (
  '66666666-6666-6666-6666-666666666666',
  '11111111-1111-1111-1111-111111111111',
  '44444444-4444-4444-4444-444444444444',
  'Main Hall - Station Alpha',
  'ONLINE',
  'agent-macbook-pro-m2',
  '55555555-5555-5555-5555-555555555551',
  '55555555-5555-5555-5555-555555555552',
  '2.0.4',
  NOW()
) ON CONFLICT DO NOTHING;

-- 6. Template & Elements
INSERT INTO templates (id, tenant_id, name, canvas_width, canvas_height, dpi, background_color)
VALUES (
  '77777777-7777-7777-7777-777777777777',
  '11111111-1111-1111-1111-111111111111',
  'Tech Gala 3-Photo Classic Strip (4x6)',
  1200,
  1800,
  300,
  '#090d16'
) ON CONFLICT DO NOTHING;

INSERT INTO template_elements (id, tenant_id, template_id, type, x, y, width, height, z_index, color, text, font_size, slot_index)
VALUES
-- Photo Slot 1
('88888888-8888-8888-8888-888888888801', '11111111-1111-1111-1111-111111111111', '77777777-7777-7777-7777-777777777777', 'PHOTO_SLOT', 80, 80, 1040, 460, 1, NULL, NULL, NULL, 0),
-- Photo Slot 2
('88888888-8888-8888-8888-888888888802', '11111111-1111-1111-1111-111111111111', '77777777-7777-7777-7777-777777777777', 'PHOTO_SLOT', 80, 580, 1040, 460, 1, NULL, NULL, NULL, 1),
-- Photo Slot 3
('88888888-8888-8888-8888-888888888803', '11111111-1111-1111-1111-111111111111', '77777777-7777-7777-7777-777777777777', 'PHOTO_SLOT', 80, 1080, 1040, 460, 1, NULL, NULL, NULL, 2),
-- Title Text
('88888888-8888-8888-8888-888888888804', '11111111-1111-1111-1111-111111111111', '77777777-7777-7777-7777-777777777777', 'TEXT', 80, 1600, 700, 60, 2, '#38bdf8', '{{event_name}}', 42, NULL),
-- Subtitle Text
('88888888-8888-8888-8888-888888888805', '11111111-1111-1111-1111-111111111111', '77777777-7777-7777-7777-777777777777', 'TEXT', 80, 1680, 700, 40, 2, '#94a3b8', '{{date}}  •  Session {{session_code}}', 26, NULL),
-- QR Slot
('88888888-8888-8888-8888-888888888806', '11111111-1111-1111-1111-111111111111', '77777777-7777-7777-7777-777777777777', 'QR', 960, 1580, 160, 160, 3, NULL, NULL, NULL, NULL)
ON CONFLICT DO NOTHING;

-- 7. Sample Completed Session
INSERT INTO sessions (id, tenant_id, event_id, station_id, session_code, status, customer_name, customer_email, template_id, total_photos, completed_photos)
VALUES (
  '99999999-9999-9999-9999-999999999999',
  '11111111-1111-1111-1111-111111111111',
  '44444444-4444-4444-4444-444444444444',
  '66666666-6666-6666-6666-666666666666',
  'GLA-8842',
  'COMPLETED',
  'Jordan & Maya Taylor',
  'maya.taylor@example.com',
  '77777777-7777-7777-7777-777777777777',
  3,
  3
) ON CONFLICT DO NOTHING;

-- 8. Sample Public Token (Valid for 7 days)
INSERT INTO public_tokens (id, tenant_id, session_id, token, expires_at, is_revoked, access_count)
VALUES (
  'aaaaaaaa-1111-2222-3333-444444444444',
  '11111111-1111-1111-1111-111111111111',
  '99999999-9999-9999-9999-999999999999',
  'gala-vip-sample-token-8842',
  NOW() + INTERVAL '7 days',
  FALSE,
  4
) ON CONFLICT DO NOTHING;
