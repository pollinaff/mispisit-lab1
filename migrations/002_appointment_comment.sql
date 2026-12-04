-- Up Migration
ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS comment TEXT NOT NULL DEFAULT 'без комментария';

-- Down Migration
ALTER TABLE appointments DROP COLUMN IF EXISTS comment;
