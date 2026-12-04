-- Up Migration
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS consent_at TIMESTAMPTZ;

-- Down Migration
ALTER TABLE users DROP COLUMN IF EXISTS consent_at;
