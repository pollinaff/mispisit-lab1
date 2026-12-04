const express = require("express");
const users = require("../actions/users");

const router = express.Router();

router.get("/login", (req, res) => {
  if (req.session.user) return res.redirect("/");
  res.render("auth/login", {
    title: "Вход",
    error: req.query.error || "",
  });
});

router.post("/login", async (req, res, next) => {
  try {
    const login = req.body.login || "";
    const password = req.body.password || "";
    const row = await users.findByLogin(login);
    if (!row || !users.checkPassword(password, row.password_hash)) {
      return res.redirect("/login?error=" + encodeURIComponent("Неверный логин или пароль"));
    }
    req.session.user = {
      id: row.id,
      login: row.login,
      role: row.role,
      patientId: row.patient_id,
      fullName: row.full_name || row.login,
    };
    return res.redirect("/");
  } catch (err) {
    return next(err);
  }
});

router.get("/register", (req, res) => {
  if (req.session.user) return res.redirect("/");
  res.render("auth/register", {
    title: "Регистрация пациента",
    error: req.query.error || "",
  });
});

router.post("/register", async (req, res, next) => {
  try {
    const fullName = (req.body.fullName || "").trim();
    const login = (req.body.login || "").trim();
    const password = req.body.password || "";
    if (!fullName || login.length < 3 || password.length < 4) {
      return res.redirect("/register?error=" + encodeURIComponent("Укажите ФИО, логин от 3 символов и пароль от 4 символов"));
    }
    if (req.body.consent !== "yes") {
      return res.redirect("/register?error=" + encodeURIComponent("Нужно отдельное согласие на обработку персональных данных"));
    }
    const taken = await users.findByLogin(login);
    if (taken) {
      return res.redirect("/register?error=" + encodeURIComponent("Такой логин уже занят"));
    }
    const user = await users.registerPatient({
      fullName,
      phone: req.body.phone || "",
      birthDate: req.body.birthDate || null,
      login,
      password,
    });
    req.session.user = user;
    return res.redirect("/cabinet");
  } catch (err) {
    return next(err);
  }
});

router.get("/help", (_req, res) => {
  res.render("help", { title: "Помощь" });
});

router.get("/privacy", (_req, res) => {
  res.render("privacy", { title: "Политика обработки данных" });
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/login"));
});

module.exports = router;
