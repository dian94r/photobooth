-- 015_add_user_role.sql

-- Drop the existing constraint
ALTER TABLE profiles DROP CONSTRAINT profiles_role_check;

-- Add the new constraint with 'USER' role
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check 
  CHECK (role IN ('PLATFORM_OWNER', 'TENANT_ADMIN', 'OPERATOR', 'USER'));

-- Optional: If you want the default to be USER instead of OPERATOR
-- We'll keep it as OPERATOR to match existing 003_users.sql, 
-- but self-registered users will explicitly get 'USER'.
