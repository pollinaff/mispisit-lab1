const express = require("express");
const multer = require("multer");
const doctors = require("../actions/doctors");
const { parseCsv, toCsv } = require("../actions/csv");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 },
});

router.get("/", async (req, res, next) => {
  try {
    const items = await doctors.readAll();
    res.render("doctors/list", {
      title: "Врачи",
      items,
      notice: req.query.notice || "",
      error: req.query.error || "",
    });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const fullName = req.body.fullName || "";
    const specialty = req.body.specialty || "";
    const room = req.body.room || "";
    if (!fullName.trim() || !specialty.trim()) {
      return res.redirect("/doctors?error=" + encodeURIComponent("Укажите ФИО врача и специальность"));
    }
    await doctors.create({ fullName, specialty, room });
    return res.redirect("/doctors?notice=" + encodeURIComponent("Врач сохранён"));
  } catch (err) {
    next(err);
  }
});

router.get("/export.csv", async (_req, res, next) => {
  try {
    const items = await doctors.readAll();
    const body = toCsv(
      ["full_name", "specialty", "room"],
      items.map((item) => [item.fullName, item.specialty, item.room])
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=doctors.csv");
    res.send(body);
  } catch (err) {
    next(err);
  }
});

router.post("/import", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.redirect("/doctors?error=" + encodeURIComponent("Выберите CSV-файл"));
    }
    const rows = parseCsv(req.file.buffer.toString("utf8"));
    let saved = 0;
    for (const row of rows) {
      const [fullName, specialty, room] = row;
      if (!fullName || !specialty || fullName.toLowerCase() === "full_name") continue;
      await doctors.create({ fullName, specialty, room: room || "" });
      saved += 1;
    }
    return res.redirect("/doctors?notice=" + encodeURIComponent(`Загружено строк: ${saved}`));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
