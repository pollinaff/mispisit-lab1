const { pool } = require("../db/pool");

const WEEKDAYS = ["", "пн", "вт", "ср", "чт", "пт", "сб", "вс"];

function weekdayNumber(value) {
  const text = String(value || "").trim().toLowerCase();
  const names = {
    пн: 1, вт: 2, ср: 3, чт: 4, пт: 5, сб: 6, вс: 7,
    mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7,
  };
  if (names[text]) return names[text];
  const number = Number(text);
  if (number >= 1 && number <= 7) return number;
  return null;
}

function formatTime(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 5);
  const hours = String(value.getUTCHours()).padStart(2, "0");
  const minutes = String(value.getUTCMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function mapSlot(row) {
  return {
    id: row.id,
    doctorId: row.doctor_id,
    doctorName: row.full_name,
    specialty: row.specialty,
    room: row.room,
    weekday: row.weekday,
    weekdayName: WEEKDAYS[row.weekday] || String(row.weekday),
    timeFrom: formatTime(row.time_from),
    timeTo: formatTime(row.time_to),
  };
}

async function readAll() {
  const result = await pool.query(
    `SELECT s.id, s.doctor_id, s.weekday, s.time_from, s.time_to,
            d.full_name, d.specialty, d.room
     FROM schedule_slots s
     JOIN doctors d ON d.id = s.doctor_id
     ORDER BY d.full_name, s.weekday, s.time_from`
  );
  return result.rows.map(mapSlot);
}

async function create(payload) {
  const weekday = weekdayNumber(payload.weekday);
  if (!weekday) {
    const error = new Error("День недели укажите числом 1–7 или сокращением пн–вс");
    error.status = 400;
    throw error;
  }
  const result = await pool.query(
    `INSERT INTO schedule_slots (doctor_id, weekday, time_from, time_to)
     SELECT $1, $2, $3, $4
     WHERE NOT EXISTS (
       SELECT 1 FROM schedule_slots
       WHERE doctor_id = $1 AND weekday = $2 AND time_from = $3::time
     )
     RETURNING id`,
    [Number(payload.doctorId), weekday, payload.timeFrom, payload.timeTo]
  );
  return result.rows.length > 0;
}

async function createForDoctorName(doctorName, weekday, timeFrom, timeTo) {
  const found = await pool.query(
    `SELECT id FROM doctors WHERE lower(full_name) = lower($1)`,
    [doctorName.trim()]
  );
  if (found.rows.length === 0) {
    const error = new Error(`Врач «${doctorName}» не найден в справочнике`);
    error.status = 400;
    throw error;
  }
  return create({
    doctorId: found.rows[0].id,
    weekday,
    timeFrom,
    timeTo,
  });
}

module.exports = {
  WEEKDAYS,
  weekdayNumber,
  readAll,
  create,
  createForDoctorName,
};
