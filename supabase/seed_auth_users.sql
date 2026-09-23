-- ==============================================================================
-- PHOTOBOOTH PLATFORM — SEED AUTH USERS (Development / Testing)
-- ==============================================================================
-- Jalankan di: Supabase Dashboard → SQL Editor
-- Jalankan SETELAH seed.sql (tenant, event, station sudah ada)
--
-- Credentials untuk login di localhost:3000/login:
--   Admin    → admin@luminarystudio.io    / Admin@Luminary2026!
--   Operator → operator@luminarystudio.io / Operator@Luminary2026!
-- ==============================================================================

DO $$
DECLARE
  v_admin_uuid    UUID := gen_random_uuid();
  v_operator_uuid UUID := gen_random_uuid();
  v_tenant_id     UUID := '11111111-1111-1111-1111-111111111111';
BEGIN

  -- ============================================================
  -- ADMIN USER: admin@luminarystudio.io / Admin@Luminary2026!
  -- ============================================================
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'admin@luminarystudio.io') THEN

    INSERT INTO auth.users (
      id, instance_id, aud, role, email,
      encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data,
      is_super_admin, created_at, updated_at, last_sign_in_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES (
      v_admin_uuid,
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated',
      'admin@luminarystudio.io',
      crypt('Admin@Luminary2026!', gen_salt('bf')),
      NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Alex Vance","role":"TENANT_ADMIN"}'::jsonb,
      FALSE, NOW(), NOW(), NOW(),
      '', '', '', ''
    );

    INSERT INTO auth.identities (
      id, provider_id, user_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) VALUES (
      v_admin_uuid,
      'admin@luminarystudio.io',  -- provider_id = email untuk email provider
      v_admin_uuid,
      json_build_object('sub', v_admin_uuid::text, 'email', 'admin@luminarystudio.io')::jsonb,
      'email', NOW(), NOW(), NOW()
    );

    INSERT INTO profiles (id, tenant_id, user_id, email, full_name, role)
    VALUES (
      gen_random_uuid(), v_tenant_id, v_admin_uuid,
      'admin@luminarystudio.io', 'Alex Vance', 'TENANT_ADMIN'
    );

    RAISE NOTICE 'Admin user created: % (%)', 'admin@luminarystudio.io', v_admin_uuid;
  ELSE
    RAISE NOTICE 'Admin user already exists, skipping.';
  END IF;

  -- ============================================================
  -- OPERATOR USER: operator@luminarystudio.io / Operator@Luminary2026!
  -- ============================================================
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'operator@luminarystudio.io') THEN

    INSERT INTO auth.users (
      id, instance_id, aud, role, email,
      encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data,
      is_super_admin, created_at, updated_at, last_sign_in_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES (
      v_operator_uuid,
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated',
      'operator@luminarystudio.io',
      crypt('Operator@Luminary2026!', gen_salt('bf')),
      NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Sam Rivera","role":"OPERATOR"}'::jsonb,
      FALSE, NOW(), NOW(), NOW(),
      '', '', '', ''
    );

    INSERT INTO auth.identities (
      id, provider_id, user_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) VALUES (
      v_operator_uuid,
      'operator@luminarystudio.io',  -- provider_id = email untuk email provider
      v_operator_uuid,
      json_build_object('sub', v_operator_uuid::text, 'email', 'operator@luminarystudio.io')::jsonb,
      'email', NOW(), NOW(), NOW()
    );

    INSERT INTO profiles (id, tenant_id, user_id, email, full_name, role)
    VALUES (
      gen_random_uuid(), v_tenant_id, v_operator_uuid,
      'operator@luminarystudio.io', 'Sam Rivera', 'OPERATOR'
    );

    RAISE NOTICE 'Operator user created: % (%)', 'operator@luminarystudio.io', v_operator_uuid;
  ELSE
    RAISE NOTICE 'Operator user already exists, skipping.';
  END IF;

END;
$$;

-- ==============================================================================
-- VERIFIKASI — Jalankan setelah DO block di atas berhasil
-- ==============================================================================
SELECT
  u.id,
  u.email,
  u.email_confirmed_at IS NOT NULL AS email_verified,
  p.full_name,
  p.role,
  p.tenant_id
FROM auth.users u
LEFT JOIN profiles p ON p.user_id = u.id
WHERE u.email IN ('admin@luminarystudio.io', 'operator@luminarystudio.io');
