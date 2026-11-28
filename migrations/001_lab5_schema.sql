-- Up Migration
CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  patient_name TEXT NOT NULL,
  doctor_name TEXT NOT NULL,
  specialty TEXT NOT NULL,
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  status TEXT NOT NULL DEFAULT 'подтверждена',
  owner_role TEXT NOT NULL DEFAULT 'patient',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_events (
  id SERIAL PRIMARY KEY,
  event_kind TEXT NOT NULL,
  message TEXT NOT NULL,
  appointment_id INTEGER REFERENCES appointments(id),
  record_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'новое',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Down Migration
DROP TABLE IF EXISTS system_events;
DROP TABLE IF EXISTS appointments;
