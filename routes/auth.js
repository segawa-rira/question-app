var express = require("express");
var router = express.Router();
var crypto = require("crypto");
var scrypt = require("util").promisify(crypto.scrypt);
var prisma = require("../lib/prisma");
var helpers = require("../lib/helpers");

async function hashPassword(password) {
  var salt = crypto.randomBytes(16).toString("hex");
  var key = await scrypt(password, salt, 64);
  return salt + ":" + key.toString("hex");
}

async function verifyPassword(password, hash) {
  var parts = hash.split(":");
  var key = await scrypt(password, parts[0], 64);
  var expected = Buffer.from(parts[1], "hex");
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}

// ログイン時にセッションIDを作り直し、DBへの保存後に移動する。
function login(req, res, next, userId) {
  req.session.regenerate(function (error) {
    if (error) return next(error);
    req.session.userId = userId;
    req.session.save(function (error) {
      if (error) return next(error);
      res.redirect(303, "/");
    });
  });
}

router.get("/register", function (req, res) {
  res.render("auth", { registering: true, message: "" });
});
router.get("/login", function (req, res) {
  res.render("auth", { registering: false, message: "" });
});
router.post("/register", async function (req, res, next) {
  var username = typeof req.body.username === "string" ? req.body.username.trim().toLowerCase() : "";
  var password = req.body.password;
  var name = helpers.text(req.body.name, "表示名", 50);
  if (!/^[a-z0-9_-]{3,30}$/.test(username)) {
    return res.status(400).render("auth", { registering: true, message: "ユーザーIDは半角英数字・_・-の3〜30文字で入力してください。" });
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    return res.status(400).render("auth", { registering: true, message: "パスワードは8〜128文字で入力してください。" });
  }
  try {
    var user = await prisma.user.create({
      data: { username: username, name: name, passwordHash: await hashPassword(password) }
    });
    login(req, res, next, user.id);
  } catch (error) {
    if (error.code !== "P2002") throw error;
    res.status(409).render("auth", { registering: true, message: "このユーザーIDはすでに使われています。" });
  }
});
router.post("/login", async function (req, res, next) {
  var username = typeof req.body.username === "string" ? req.body.username.trim().toLowerCase() : "";
  var password = req.body.password;
  if (typeof password !== "string" || password.length > 128 || !/^[a-z0-9_-]{3,30}$/.test(username)) {
    return res.status(400).render("auth", { registering: false, message: "ユーザーIDとパスワードを確認してください。" });
  }
  var user = await prisma.user.findUnique({ where: { username: username } });
  // 存在しないIDでも同じハッシュ計算を行う。
  var dummy = "00000000000000000000000000000000:" + "00".repeat(64);
  var matches = await verifyPassword(password, user ? user.passwordHash : dummy);
  if (!user || !matches) {
    return res.status(400).render("auth", { registering: false, message: "ユーザーIDとパスワードを確認してください。" });
  }
  login(req, res, next, user.id);
});
router.post("/logout", function (req, res, next) {
  req.session.destroy(function (error) {
    if (error) return next(error);
    res.clearCookie("question.sid", { path: "/" });
    res.redirect(303, "/");
  });
});
module.exports = router;
