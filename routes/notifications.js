var express = require("express");
var router = express.Router();
var prisma = require("../lib/prisma");
var helpers = require("../lib/helpers");
router.use(helpers.requireLogin);

router.get("/", async function (req, res, next) {
  var notifications = await prisma.notification.findMany({
    where: { userId: res.locals.currentUser.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: { answer: { select: { questionId: true } } }
  });
  res.render("notifications", { notifications: notifications });
});

router.post("/:id/read", async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var result = await prisma.notification.updateMany({
    where: { id: id, userId: res.locals.currentUser.id }, data: { isRead: true }
  });
  if (!result.count) throw helpers.httpError(404, "通知が見つかりません。");
  res.redirect(303, "/notifications");
});
router.post("/:id/unread", async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var result = await prisma.notification.updateMany({
    where: { id: id, userId: res.locals.currentUser.id }, data: { isRead: false }
  });
  if (!result.count) throw helpers.httpError(404, "通知が見つかりません。");
  res.redirect(303, "/notifications");
});
module.exports = router;
