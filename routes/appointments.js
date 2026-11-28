const express = require("express");
const appointments = require("../actions/appointments");
const events = require("../actions/events");
const doctors = require("../actions/doctors");
const { toCsv } = require("../actions/csv");

const router = express.Router();

router.get("/", async (_req, res, next) => {
  try {
    const items = await appointments.readAll();
    res.render("appointments/list", {
      title: "Список записей",
      items,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/export.csv", async (_req, res, next) => {
  try {
    const items = await appointments.readAll();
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
    const doctorList = await doctors.readAll();
    res.render("appointments/new", {
      title: "Новая запись на приём",
      doctors: doctorList,
      form: {
        patientName: "",
        doctorName: "",
        specialty: "",
        date: "",
        time: "",
        comment: "",
        doctorId: "",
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
    };

    if (form.doctorId) {
      const doctor = await doctors.getById(form.doctorId);
      if (doctor) {
        form.doctorName = doctor.fullName;
        form.specialty = doctor.specialty;
      }
    }

    const missing = Object.entries(form)
      .filter(([key]) => key !== "comment" && key !== "doctorId")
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
