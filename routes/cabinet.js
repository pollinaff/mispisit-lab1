const express = require("express");
const appointments = require("../actions/appointments");
const doctors = require("../actions/doctors");
const patients = require("../actions/patients");
const booking = require("../actions/booking");
const events = require("../actions/events");

const router = express.Router();

router.get("/", async (req, res, next) => {
  try {
    const items = await appointments.readByPatient(req.session.user.patientId);
    res.render("cabinet/home", {
      title: "Мои записи",
      items,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/book", async (req, res, next) => {
  try {
    const doctorList = await doctors.readAll();
    const doctorId = req.query.doctorId || "";
    const date = req.query.date || "";
    let offer = null;
    if (doctorId && date) offer = await booking.freeSlots(doctorId, date);
    res.render("cabinet/book", {
      title: "Запись к врачу",
      doctors: doctorList,
      doctorId,
      date,
      offer,
      error: req.query.error || "",
    });
  } catch (err) {
    next(err);
  }
});

router.post("/book", async (req, res, next) => {
  try {
    const doctorId = req.body.doctorId || "";
    const date = req.body.date || "";
    const time = req.body.time || "";
    const patient = await patients.getById(req.session.user.patientId);
    const doctor = await doctors.getById(doctorId);
    if (!patient || !doctor || !date || !time) {
      return res.redirect("/cabinet/book?error=" + encodeURIComponent("Выберите врача, дату и свободное время"));
    }
    const offer = await booking.freeSlots(doctor.id, date);
    if (!offer || !offer.free.includes(time)) {
      return res.redirect(
        `/cabinet/book?doctorId=${doctor.id}&date=${date}&error=` +
          encodeURIComponent("Это время уже занято или врач в этот день не принимает")
      );
    }
    const created = await appointments.create({
      patientName: patient.fullName,
      patientId: patient.id,
      doctorName: doctor.fullName,
      specialty: doctor.specialty,
      date,
      time,
      comment: "запись из личного кабинета пациента",
    });
    await events.createForAppointment(created);
    return res.redirect("/cabinet");
  } catch (err) {
    if (err.status === 400) {
      return res.redirect("/cabinet/book?error=" + encodeURIComponent(err.message));
    }
    return next(err);
  }
});

router.post("/:id/cancel", async (req, res, next) => {
  try {
    const item = await appointments.getById(req.params.id);
    if (!item || Number(item.patientId) !== Number(req.session.user.patientId)) {
      return res.status(403).render("access-denied", {
        title: "Отказ в доступе",
        attemptedAction: `Отменить запись №${req.params.id}`,
        reason: "Пациент может отменить только свою запись.",
        actor: "patient",
      });
    }
    const cancelled = await appointments.cancel(item.id);
    await events.createForCancel(cancelled);
    return res.redirect("/cabinet");
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
