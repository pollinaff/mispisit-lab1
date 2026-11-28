const path = require("path");

async function applyMigrations() {
  const imported = require("node-pg-migrate");
  const runner =
    typeof imported === "function" ? imported : imported.runner || imported.default;

  await runner({
    databaseUrl: process.env.DATABASE_URL || "postgres://app:app@db:5432/app",
    dir: path.join(__dirname, "..", "migrations"),
    direction: "up",
    migrationsTable: "pgmigrations",
    count: Infinity,
    log: (message) => console.log(message),
  });
}

module.exports = {
  applyMigrations,
};
