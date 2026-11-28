const { pool } = require("../db/pool");

function mapDoctor(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    specialty: row.specialty,
    room: row.room,
  };
}

async function readAll() {
  const result = await pool.query(
    `SELECT id, full_name, specialty, room
     FROM doctors
     ORDER BY full_name`
  );
  return result.rows.map(mapDoctor);
}

async function getById(id) {
  const result = await pool.query(
    `SELECT id, full_name, specialty, room FROM doctors WHERE id = $1`,
    [Number(id)]
  );
  if (result.rows.length === 0) return null;
  return mapDoctor(result.rows[0]);
}

async function create(payload) {
  const result = await pool.query(
    `INSERT INTO doctors (full_name, specialty, room)
     VALUES ($1, $2, $3)
     ON CONFLICT (full_name) DO UPDATE
       SET specialty = EXCLUDED.specialty, room = EXCLUDED.room
     RETURNING id, full_name, specialty, room`,
    [payload.fullName.trim(), payload.specialty.trim(), (payload.room || "").trim()]
  );
  return mapDoctor(result.rows[0]);
}

module.exports = {
  readAll,
  getById,
  create,
};
