const express = require("express");
const path = require("path");
const session = require("express-session");
const appointmentsRouter = require("./routes/appointments");
const notificationsRouter = require("./routes/notifications");
const doctorsRouter = require("./routes/doctors");
const scheduleRouter = require("./routes/schedule");
const patientsRouter = require("./routes/patients");
const authRouter = require("./routes/auth");
const cabinetRouter = require("./routes/cabinet");
const { applyMigrations } = require("./db/migrate");
const { ensureRegistrar } = require("./actions/users");

const app = express();
const PORT = process.env.PORT || 8080;

const PROJECT_NAME = "Электронная система записи к врачу";
const PROJECT_DESCRIPTION =
  "Рабочее место регистратуры и личный кабинет пациента городской поликлиники";
const VERSION = "0.0.7";

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: "mispisit-feofanova",
  resave: false,
  saveUninitialized: false,
}));

app.use((req, res, next) => {
  res.locals.projectName = PROJECT_NAME;
  res.locals.projectDescription = PROJECT_DESCRIPTION;
  res.locals.version = VERSION;
  res.locals.currentPath = req.path;
  res.locals.user = req.session.user || null;
  next();
});

function requireRegistrar(req, res, next) {
  if (!req.session.user) return res.redirect("/login");
  if (req.session.user.role !== "registrar") {
    return res.status(403).render("access-denied", {
      title: "Отказ в доступе",
      attemptedAction: "Открыть раздел регистратуры",
      reason: "Пациент видит только свои записи и свободное время врачей. Картотека, расписание и чужие визиты ему недоступны.",
      actor: req.session.user.fullName,
    });
  }
  return next();
}

function requirePatient(req, res, next) {
  if (!req.session.user) return res.redirect("/login");
  if (req.session.user.role !== "patient") return res.redirect("/");
  return next();
}

app.get("/", (req, res) => {
  if (!req.session.user) return res.render("public", { title: "Запись к врачу" });
  if (req.session.user.role === "patient") return res.redirect("/cabinet");
  return res.render("index", { title: "Главная" });
});

app.use("/", authRouter);
app.use("/cabinet", requirePatient, cabinetRouter);
app.use("/appointments", requireRegistrar, appointmentsRouter);
app.use("/notifications", requireRegistrar, notificationsRouter);
app.use("/doctors", requireRegistrar, doctorsRouter);
app.use("/schedule", requireRegistrar, scheduleRouter);
app.use("/patients", requireRegistrar, patientsRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).type("text").send("Внутренняя ошибка сервера");
});

async function start() {
  await applyMigrations();
  await ensureRegistrar();
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`${PROJECT_NAME} v${VERSION} on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start application:", err);
  process.exit(1);
});
