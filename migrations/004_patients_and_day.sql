-- Up Migration
CREATE TABLE IF NOT EXISTS patients (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  birth_date DATE,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS patient_id INTEGER REFERENCES patients(id);

INSERT INTO patients (full_name, phone, birth_date, note)
SELECT 'Иванов Иван Иванович', '89000000001', DATE '1985-04-12', 'учебная карточка'
WHERE NOT EXISTS (
  SELECT 1 FROM patients WHERE full_name = 'Иванов Иван Иванович' AND phone = '89000000001'
);

-- Down Migration
ALTER TABLE appointments DROP COLUMN IF EXISTS patient_id;
DROP TABLE IF EXISTS patients;
