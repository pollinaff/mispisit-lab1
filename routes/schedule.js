const express = require("express");
const multer = require("multer");
const doctors = require("../actions/doctors");
const schedule = require("../actions/schedule");
const { parseCsv, toCsv } = require("../actions/csv");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 },
});

router.get("/", async (req, res, next) => {
  try {
    const [items, doctorList] = await Promise.all([
      schedule.readAll(),
      doctors.readAll(),
    ]);
    res.render("schedule/list", {
      title: "Расписание врачей",
      items,
      doctors: doctorList,
      notice: req.query.notice || "",
      error: req.query.error || "",
    });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    await schedule.create({
      doctorId: req.body.doctorId,
      weekday: req.body.weekday,
      timeFrom: req.body.timeFrom,
      timeTo: req.body.timeTo,
    });
    return res.redirect("/schedule?notice=" + encodeURIComponent("Интервал добавлен"));
  } catch (err) {
    if (err.status === 400) {
      return res.redirect("/schedule?error=" + encodeURIComponent(err.message));
    }
    return next(err);
  }
});

router.get("/export.csv", async (_req, res, next) => {
  try {
    const items = await schedule.readAll();
    const body = toCsv(
      ["doctor_name", "weekday", "time_from", "time_to"],
      items.map((item) => [item.doctorName, item.weekdayName, item.timeFrom, item.timeTo])
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=schedule.csv");
    res.send(body);
  } catch (err) {
    next(err);
  }
});

router.post("/import", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.redirect("/schedule?error=" + encodeURIComponent("Выберите CSV-файл"));
    }
    const rows = parseCsv(req.file.buffer.toString("utf8"));
    let saved = 0;
    for (const row of rows) {
      const [doctorName, weekday, timeFrom, timeTo] = row;
      if (!doctorName || !weekday || doctorName.toLowerCase() === "doctor_name") continue;
      await schedule.createForDoctorName(doctorName, weekday, timeFrom, timeTo);
      saved += 1;
    }
    return res.redirect("/schedule?notice=" + encodeURIComponent(`Загружено строк: ${saved}`));
  } catch (err) {
    if (err.status === 400) {
      return res.redirect("/schedule?error=" + encodeURIComponent(err.message));
    }
    return next(err);
  }
});

module.exports = router;
