const { pool } = require("../db/pool");
const doctors = require("./doctors");

function formatTime(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 5);
  const hours = String(value.getUTCHours()).padStart(2, "0");
  const minutes = String(value.getUTCMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function timesBetween(from, to) {
  const [fromHour, fromMinute] = from.split(":").map(Number);
  const [toHour, toMinute] = to.split(":").map(Number);
  let cursor = fromHour * 60 + fromMinute;
  const end = toHour * 60 + toMinute;
  const slots = [];
  while (cursor + 30 <= end) {
    const hours = String(Math.floor(cursor / 60)).padStart(2, "0");
    const minutes = String(cursor % 60).padStart(2, "0");
    slots.push(`${hours}:${minutes}`);
    cursor += 30;
  }
  return slots;
}

async function freeSlots(doctorId, date) {
  const doctor = await doctors.getById(doctorId);
  if (!doctor) return null;
  const [windows, taken] = await Promise.all([
    pool.query(
      `SELECT time_from, time_to
       FROM schedule_slots
       WHERE doctor_id = $1 AND weekday = EXTRACT(ISODOW FROM $2::date)
       ORDER BY time_from`,
      [Number(doctorId), date]
    ),
    pool.query(
      `SELECT appointment_time
       FROM appointments
       WHERE doctor_name = $1 AND appointment_date = $2::date AND status <> 'отменена'`,
      [doctor.fullName, date]
    ),
  ]);
  const busy = new Set(taken.rows.map((row) => formatTime(row.appointment_time)));
  const free = [];
  windows.rows.forEach((row) => {
    timesBetween(formatTime(row.time_from), formatTime(row.time_to)).forEach((time) => {
      if (!busy.has(time) && !free.includes(time)) free.push(time);
    });
  });
  return { doctor, free };
}

module.exports = {
  freeSlots,
};
