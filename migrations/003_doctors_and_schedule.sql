-- Up Migration
CREATE TABLE IF NOT EXISTS doctors (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL UNIQUE,
  specialty TEXT NOT NULL,
  room TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schedule_slots (
  id SERIAL PRIMARY KEY,
  doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  time_from TIME NOT NULL,
  time_to TIME NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO doctors (full_name, specialty, room) VALUES
  ('Апахова К.Д.', 'Хирург', '204'),
  ('Петров И.В.', 'Терапевт', '101'),
  ('Соколова А.В.', 'Педиатр', '305')
ON CONFLICT (full_name) DO NOTHING;

INSERT INTO schedule_slots (doctor_id, weekday, time_from, time_to)
SELECT d.id, w.day, TIME '09:00', TIME '12:00'
FROM doctors d
CROSS JOIN (VALUES (1), (2), (3), (4), (5)) AS w(day)
WHERE d.full_name IN ('Апахова К.Д.', 'Петров И.В.', 'Соколова А.В.')
  AND NOT EXISTS (
    SELECT 1 FROM schedule_slots s
    WHERE s.doctor_id = d.id AND s.weekday = w.day AND s.time_from = TIME '09:00'
  );

-- Down Migration
DROP TABLE IF EXISTS schedule_slots;
DROP TABLE IF EXISTS doctors;
