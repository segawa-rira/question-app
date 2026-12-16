// このファイルはアプリ全体の設定と、各ルーターへの振り分けを担当する。
require("dotenv").config();
var express = require("express");
var path = require("path");
var session = require("express-session");
var crypto = require("crypto");
var prisma = require("./lib/prisma");
var PrismaSessionStore = require("./lib/session-store");
var helpers = require("./lib/helpers");
var app = express();
var production = process.env.VERCEL === "1" || process.env.NODE_ENV === "production";

if (production && !process.env.SESSION_SECRET) {
  throw new Error("Vercelの環境変数にSESSION_SECRETを設定してください。");
}

app.set("trust proxy", 1);
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: false, limit: "64kb" }));
app.use(session({
  name: "question.sid",
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
  store: new PrismaSessionStore(prisma),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: production, sameSite: "lax", maxAge: 86400000 }
}));
app.use(helpers.csrf);

app.use(async function (req, res, next) {
  res.locals.currentUser = null;
  res.locals.unreadCount = 0;
  res.locals.categories = ["授業", "課外活動", "その他"];
  // 個人ごとの通知やCSRFトークンを共有キャッシュに残さない。
  res.set("Cache-Control", "private, no-store");
  if (req.session.userId) {
    var user = await prisma.user.findUnique({
      where: { id: req.session.userId }, select: { id: true, username: true, name: true }
    });
    if (user) {
      res.locals.currentUser = user;
      res.locals.unreadCount = await prisma.notification.count({ where: { userId: user.id, isRead: false } });
    } else {
      delete req.session.userId;
    }
  }
  next();
});

// URLごとに担当ファイルを登録。質問の登録・更新・削除はquestions.js。
app.use("/", require("./routes/auth"));
app.use("/", require("./routes/index"));
app.use("/questions", require("./routes/questions"));
app.use("/", require("./routes/answers"));
app.use("/notifications", require("./routes/notifications"));
app.use(function (req, res, next) { next(helpers.httpError(404, "ページが見つかりません。")); });
app.use(function (error, req, res, next) {
  console.error(error.code || error.status || "ERROR", error.message);
  var status = error.status || (error.code === "P2025" ? 404 : error.code === "P2003" ? 409 : 500);
  if (error.type === "entity.too.large") status = 413;
  res.status(status).render("error", {
    message: status === 500 ? "処理に失敗しました。しばらくしてからお試しください。" :
      status === 409 ? "投稿が変更・削除されています。画面を更新してください。" :
      status === 404 ? "指定されたページ・投稿が見つかりません。" :
      status === 413 ? "入力内容が長すぎます。" : error.message
  });
});

if (require.main === module) {
  app.listen(process.env.PORT || 3000, function () {
    console.log("http://localhost:" + (process.env.PORT || 3000));
  });
}
module.exports = app;
