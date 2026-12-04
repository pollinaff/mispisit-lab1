const { pool } = require("../db/pool");

function formatDate(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTime(value) {
  if (!value) return "";
  if (typeof value === "string") {
    return value.length >= 5 ? value.slice(0, 5) : value;
  }
  const hours = String(value.getUTCHours()).padStart(2, "0");
  const minutes = String(value.getUTCMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function mapRow(row) {
  return {
    id: row.id,
    patientId: row.patient_id,
    patientName: row.patient_name,
    doctorName: row.doctor_name,
    specialty: row.specialty,
    date: formatDate(row.appointment_date),
    time: formatTime(row.appointment_time),
    status: row.status,
    ownerRole: row.owner_role,
    comment: row.comment || "без комментария",
  };
}

const SELECT_LIST = `SELECT id, patient_id, patient_name, doctor_name, specialty,
            appointment_date, appointment_time, status, owner_role, comment
     FROM appointments`;

async function readAll(filters) {
  const date = (filters && filters.date) || "";
  const q = (filters && filters.q) || "";
  const result = await pool.query(
    `${SELECT_LIST}
     WHERE ($1 = '' OR appointment_date = $1::date)
       AND ($2 = '' OR patient_name ILIKE '%' || $2 || '%' OR doctor_name ILIKE '%' || $2 || '%')
     ORDER BY appointment_date, appointment_time, id`,
    [date, q.trim()]
  );
  return result.rows.map(mapRow);
}

async function getById(id) {
  const result = await pool.query(`${SELECT_LIST} WHERE id = $1`, [Number(id)]);
  if (result.rows.length === 0) return null;
  return mapRow(result.rows[0]);
}

async function findActiveConflict(doctorName, date, time) {
  const result = await pool.query(
    `SELECT id FROM appointments
     WHERE doctor_name = $1
       AND appointment_date = $2::date
       AND appointment_time = $3::time
       AND status <> 'отменена'
     LIMIT 1`,
    [doctorName.trim(), date, time]
  );
  return result.rows[0] || null;
}

async function create(payload) {
  const conflict = await findActiveConflict(payload.doctorName, payload.date, payload.time);
  if (conflict) {
    const error = new Error(
      `У врача «${payload.doctorName.trim()}» на ${payload.date} ${payload.time} уже есть запись №${conflict.id}`
    );
    error.status = 400;
    throw error;
  }
  const result = await pool.query(
    `INSERT INTO appointments
      (patient_name, doctor_name, specialty, appointment_date, appointment_time, status, owner_role, comment, patient_id)
     VALUES ($1, $2, $3, $4, $5, 'подтверждена', 'patient', $6, $7)
     RETURNING id, patient_id, patient_name, doctor_name, specialty,
               appointment_date, appointment_time, status, owner_role, comment`,
    [
      payload.patientName.trim(),
      payload.doctorName.trim(),
      payload.specialty.trim(),
      payload.date,
      payload.time,
      (payload.comment || "").trim() || "без комментария",
      payload.patientId ? Number(payload.patientId) : null,
    ]
  );
  return mapRow(result.rows[0]);
}

async function cancel(id) {
  const current = await getById(id);
  if (!current) return null;
  if (current.status === "отменена") return current;
  const result = await pool.query(
    `UPDATE appointments SET status = 'отменена' WHERE id = $1
     RETURNING id, patient_id, patient_name, doctor_name, specialty,
               appointment_date, appointment_time, status, owner_role, comment`,
    [Number(id)]
  );
  return mapRow(result.rows[0]);
}

async function readDay(date) {
  const [slots, visits] = await Promise.all([
    pool.query(
      `SELECT d.full_name, d.specialty, d.room, s.time_from, s.time_to
       FROM schedule_slots s
       JOIN doctors d ON d.id = s.doctor_id
       WHERE s.weekday = EXTRACT(ISODOW FROM $1::date)
       ORDER BY d.full_name, s.time_from`,
      [date]
    ),
    pool.query(
      `${SELECT_LIST}
       WHERE appointment_date = $1::date
       ORDER BY doctor_name, appointment_time`,
      [date]
    ),
  ]);
  const byDoctor = new Map();
  slots.rows.forEach((row) => {
    if (!byDoctor.has(row.full_name)) {
      byDoctor.set(row.full_name, {
        doctorName: row.full_name,
        specialty: row.specialty,
        room: row.room,
        slots: [],
        visits: [],
      });
    }
    byDoctor.get(row.full_name).slots.push({
      timeFrom: formatTime(row.time_from),
      timeTo: formatTime(row.time_to),
    });
  });
  visits.rows.map(mapRow).forEach((visit) => {
    if (!byDoctor.has(visit.doctorName)) {
      byDoctor.set(visit.doctorName, {
        doctorName: visit.doctorName,
        specialty: visit.specialty,
        room: "",
        slots: [],
        visits: [],
      });
    }
    byDoctor.get(visit.doctorName).visits.push(visit);
  });
  return Array.from(byDoctor.values());
}

async function readByPatient(patientId) {
  const result = await pool.query(
    `${SELECT_LIST}
     WHERE patient_id = $1
     ORDER BY appointment_date DESC, appointment_time DESC, id DESC`,
    [Number(patientId)]
  );
  return result.rows.map(mapRow);
}

module.exports = {
  readAll,
  getById,
  create,
  cancel,
  readDay,
  readByPatient,
};
