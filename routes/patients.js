const express = require("express");
const multer = require("multer");
const patients = require("../actions/patients");
const { parseCsv, toCsv } = require("../actions/csv");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 },
});

router.get("/", async (req, res, next) => {
  try {
    const q = req.query.q || "";
    const items = await patients.readAll(q);
    res.render("patients/list", {
      title: "Пациенты",
      items,
      q,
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
    if (!fullName.trim()) {
      return res.redirect("/patients?error=" + encodeURIComponent("Укажите ФИО пациента"));
    }
    await patients.create({
      fullName,
      phone: req.body.phone || "",
      birthDate: req.body.birthDate || "",
      note: req.body.note || "",
    });
    return res.redirect("/patients?notice=" + encodeURIComponent("Пациент сохранён"));
  } catch (err) {
    next(err);
  }
});

router.get("/export.csv", async (_req, res, next) => {
  try {
    const items = await patients.readAll("");
    const body = toCsv(
      ["full_name", "phone", "birth_date", "note"],
      items.map((item) => [item.fullName, item.phone, item.birthDate, item.note])
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=patients.csv");
    res.send(body);
  } catch (err) {
    next(err);
  }
});

router.post("/import", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.redirect("/patients?error=" + encodeURIComponent("Выберите CSV-файл"));
    }
    const rows = parseCsv(req.file.buffer.toString("utf8"));
    let saved = 0;
    for (const row of rows) {
      const [fullName, phone, birthDate, note] = row;
      if (!fullName || fullName.toLowerCase() === "full_name") continue;
      await patients.create({ fullName, phone, birthDate, note });
      saved += 1;
    }
    return res.redirect("/patients?notice=" + encodeURIComponent(`Загружено строк: ${saved}`));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
