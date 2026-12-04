const crypto = require("crypto");
const { pool } = require("../db/pool");

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

function checkPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const next = crypto.scryptSync(password, salt, 32);
  const current = Buffer.from(hash, "hex");
  if (current.length !== next.length) return false;
  return crypto.timingSafeEqual(current, next);
}

function mapUser(row) {
  return {
    id: row.id,
    login: row.login,
    role: row.role,
    patientId: row.patient_id,
    fullName: row.full_name || "",
  };
}

async function findByLogin(login) {
  const result = await pool.query(
    `SELECT u.id, u.login, u.password_hash, u.role, u.patient_id, p.full_name
     FROM users u
     LEFT JOIN patients p ON p.id = u.patient_id
     WHERE lower(u.login) = lower($1)`,
    [login.trim()]
  );
  return result.rows[0] || null;
}

async function findPublicById(id) {
  const result = await pool.query(
    `SELECT u.id, u.login, u.role, u.patient_id, p.full_name
     FROM users u
     LEFT JOIN patients p ON p.id = u.patient_id
     WHERE u.id = $1`,
    [Number(id)]
  );
  if (result.rows.length === 0) return null;
  return mapUser(result.rows[0]);
}

async function registerPatient(payload) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const patient = await client.query(
      `INSERT INTO patients (full_name, phone, birth_date, note)
       VALUES ($1, $2, $3, 'самостоятельная регистрация')
       RETURNING id`,
      [payload.fullName.trim(), (payload.phone || "").trim(), payload.birthDate || null]
    );
    const user = await client.query(
      `INSERT INTO users (login, password_hash, role, patient_id, consent_at)
       VALUES ($1, $2, 'patient', $3, NOW())
       RETURNING id, login, role, patient_id`,
      [payload.login.trim(), hashPassword(payload.password), patient.rows[0].id]
    );
    await client.query("COMMIT");
    return {
      id: user.rows[0].id,
      login: user.rows[0].login,
      role: "patient",
      patientId: patient.rows[0].id,
      fullName: payload.fullName.trim(),
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function ensureRegistrar() {
  const existing = await findByLogin("registrator");
  if (existing) return;
  await pool.query(
    `INSERT INTO users (login, password_hash, role)
     VALUES ('registrator', $1, 'registrar')`,
    [hashPassword("registrator")]
  );
}

module.exports = {
  hashPassword,
  checkPassword,
  findByLogin,
  findPublicById,
  registerPatient,
  ensureRegistrar,
};
