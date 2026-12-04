const { pool } = require("../db/pool");

function formatDate(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function mapPatient(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    phone: row.phone || "",
    birthDate: formatDate(row.birth_date),
    note: row.note || "",
  };
}

async function readAll(queryText) {
  const q = (queryText || "").trim();
  const result = await pool.query(
    `SELECT id, full_name, phone, birth_date, note
     FROM patients
     WHERE ($1 = '' OR full_name ILIKE '%' || $1 || '%' OR phone ILIKE '%' || $1 || '%')
     ORDER BY full_name`,
    [q]
  );
  return result.rows.map(mapPatient);
}

async function getById(id) {
  const result = await pool.query(
    `SELECT id, full_name, phone, birth_date, note FROM patients WHERE id = $1`,
    [Number(id)]
  );
  if (result.rows.length === 0) return null;
  return mapPatient(result.rows[0]);
}

async function create(payload) {
  const birthDate = (payload.birthDate || "").trim() || null;
  const result = await pool.query(
    `INSERT INTO patients (full_name, phone, birth_date, note)
     VALUES ($1, $2, $3, $4)
     RETURNING id, full_name, phone, birth_date, note`,
    [
      payload.fullName.trim(),
      (payload.phone || "").trim(),
      birthDate,
      (payload.note || "").trim(),
    ]
  );
  return mapPatient(result.rows[0]);
}

module.exports = {
  readAll,
  getById,
  create,
};
