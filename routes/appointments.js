const express = require("express");
const appointments = require("../actions/appointments");
const events = require("../actions/events");
const doctors = require("../actions/doctors");
const patients = require("../actions/patients");
const { toCsv } = require("../actions/csv");

const router = express.Router();

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

router.get("/", async (req, res, next) => {
  try {
    const filters = { date: req.query.date || "", q: req.query.q || "" };
    const items = await appointments.readAll(filters);
    res.render("appointments/list", {
      title: "Список записей",
      items,
      filters,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/day", async (req, res, next) => {
  try {
    const date = req.query.date || todayIso();
    const doctorsOnDay = await appointments.readDay(date);
    res.render("appointments/day", {
      title: "Приём на день",
      date,
      doctorsOnDay,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/export.csv", async (_req, res, next) => {
  try {
    const items = await appointments.readAll({});
    const body = toCsv(
      ["id", "patient_name", "doctor_name", "specialty", "date", "time", "status", "comment"],
      items.map((item) => [
        item.id,
        item.patientName,
        item.doctorName,
        item.specialty,
        item.date,
        item.time,
        item.status,
        item.comment,
      ])
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=appointments.csv");
    res.send(body);
  } catch (err) {
    next(err);
  }
});

router.get("/new", async (_req, res, next) => {
  try {
    const [doctorList, patientList] = await Promise.all([
      doctors.readAll(),
      patients.readAll(""),
    ]);
    res.render("appointments/new", {
      title: "Новая запись на приём",
      doctors: doctorList,
      patients: patientList,
      form: {
        patientName: "",
        doctorName: "",
        specialty: "",
        date: "",
        time: "",
        comment: "",
        doctorId: "",
        patientId: "",
      },
      error: null,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/new", async (req, res, next) => {
  try {
    const form = {
      patientName: req.body.patientName || "",
      doctorName: req.body.doctorName || "",
      specialty: req.body.specialty || "",
      date: req.body.date || "",
      time: req.body.time || "",
      comment: req.body.comment || "",
      doctorId: req.body.doctorId || "",
      patientId: req.body.patientId || "",
    };

    if (form.patientId) {
      const patient = await patients.getById(form.patientId);
      if (patient) form.patientName = patient.fullName;
    }

    if (form.doctorId) {
      const doctor = await doctors.getById(form.doctorId);
      if (doctor) {
        form.doctorName = doctor.fullName;
        form.specialty = doctor.specialty;
      }
    }

    const missing = Object.entries(form)
      .filter(([key]) => key !== "comment" && key !== "doctorId" && key !== "patientId")
      .filter(([, value]) => !String(value).trim())
      .map(([key]) => key);

    if (missing.length > 0) {
      return res.status(400).render("access-denied", {
        title: "Отказ: пустые данные",
        attemptedAction: "Создать запись на приём с незаполненной формой",
        reason:
          "Система не приняла запрос: обязательные поля не заполнены (ФИО пациента, врач, специальность, дата и время).",
        actor: "Пациент / регистратор",
      });
    }

    const created = await appointments.create(form);
    await events.createForAppointment(created);
    return res.redirect(`/appointments/${created.id}`);
  } catch (err) {
    if (err.status === 400) {
      return res.status(400).render("access-denied", {
        title: "Отказ: время занято",
        attemptedAction: "Создать запись на уже занятое время врача",
        reason: err.message,
        actor: "Регистратор",
      });
    }
    return next(err);
  }
});

router.post("/:id/cancel", async (req, res, next) => {
  try {
    const cancelled = await appointments.cancel(req.params.id);
    if (!cancelled) {
      return res.status(404).render("access-denied", {
        title: "Отказ: запись не найдена",
        attemptedAction: `Отменить запись №${req.params.id}`,
        reason: "Запись с таким номером отсутствует в системе.",
        actor: "Регистратор",
      });
    }
    await events.createForCancel(cancelled);
    return res.redirect(`/appointments/${cancelled.id}`);
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const role = (req.query.as || "patient").toLowerCase();
    const item = await appointments.getById(req.params.id);

    if (!item) {
      return res.status(404).render("access-denied", {
        title: "Отказ: запись не найдена",
        attemptedAction: `Открыть карточку записи №${req.params.id}`,
        reason: "Запись с таким номером отсутствует в системе.",
        actor: role,
      });
    }

    if (role === "guest") {
      return res.status(403).render("access-denied", {
        title: "Отказ: недостаточно прав",
        attemptedAction: `Открыть карточку записи №${item.id} пациента «${item.patientName}»`,
        reason:
          "Роль «гость» не имеет доступа к персональным данным записи. Войдите как пациент или регистратор.",
        actor: "guest",
      });
    }

    return res.render("appointments/show", {
      title: `Запись №${item.id}`,
      item,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
