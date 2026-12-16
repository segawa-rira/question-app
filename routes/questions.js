var express = require("express");
var router = express.Router();
var prisma = require("../lib/prisma");
var helpers = require("../lib/helpers");

// Create: フォームの値を検証し、ログイン中のユーザーIDとともに保存。
router.post("/", helpers.requireLogin, async function (req, res, next) {
  var data = helpers.questionData(req.body);
  data.name = res.locals.currentUser.name;
  data.userId = res.locals.currentUser.id;
  var question = await prisma.question.create({ data: data });
  res.redirect(303, "/questions/" + question.id);
});

router.get("/:id", async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var question = await prisma.question.findUnique({
    where: { id: id },
    include: {
      answers: {
        orderBy: [{ isBest: "desc" }, { createdAt: "asc" }, { id: "asc" }],
        include: { _count: { select: { likes: true } } }
      }
    }
  });
  if (!question) throw helpers.httpError(404, "質問が見つかりません。");
  var likedIds = [];
  if (res.locals.currentUser) {
    var likes = await prisma.like.findMany({
      where: { userId: res.locals.currentUser.id, answer: { questionId: id } },
      select: { answerId: true }
    });
    likedIds = likes.map(function (like) { return like.answerId; });
  }
  res.render("detail", { question: question, likedIds: likedIds });
});

// Delete: 本人の質問だけを削除。回答・いいね・通知もDBの外部キーで削除。
router.post("/:id/delete", helpers.requireLogin, async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var userId = res.locals.currentUser.id;
  var question = await prisma.question.findUnique({ where: { id: id } });
  helpers.requireOwner(question, userId);
  await prisma.question.deleteMany({ where: { id: id, userId: userId } });
  res.redirect(303, "/");
});

router.get("/:id/edit", helpers.requireLogin, async function (req, res, next) {
  var question = await prisma.question.findUnique({ where: { id: helpers.getId(req.params.id) } });
  helpers.requireOwner(question, res.locals.currentUser.id);
  res.render("edit", { question: question });
});

// Update: URLのIDとログイン中のユーザーIDの両方で対象を限定。
router.post("/:id/edit", helpers.requireLogin, async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var userId = res.locals.currentUser.id;
  var question = await prisma.question.findUnique({ where: { id: id } });
  helpers.requireOwner(question, userId);
  var data = helpers.questionData(req.body);
  await prisma.question.updateMany({ where: { id: id, userId: userId }, data: data });
  res.redirect(303, "/questions/" + id);
});

// 解決状態は、質問者だけが未解決・解決済みの両方に変更できる。
router.post("/:id/status", helpers.requireLogin, async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var userId = res.locals.currentUser.id;
  if (!["true", "false"].includes(req.body.isResolved)) {
    throw helpers.httpError(400, "解決状態が正しくありません。");
  }
  var question = await prisma.question.findUnique({ where: { id: id } });
  helpers.requireOwner(question, userId);
  await prisma.question.updateMany({
    where: { id: id, userId: userId }, data: { isResolved: req.body.isResolved === "true" }
  });
  res.redirect(303, "/questions/" + id);
});

// 1つの質問から、回答を1つだけベストアンサーにする。
router.post("/:id/best", helpers.requireLogin, async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var answerId = helpers.getId(req.body.answerId);
  var userId = res.locals.currentUser.id;
  await helpers.transaction(prisma, async function (tx) {
    var question = await tx.question.findUnique({ where: { id: id } });
    helpers.requireOwner(question, userId);
    var answer = await tx.answer.findFirst({ where: { id: answerId, questionId: id } });
    if (!answer) throw helpers.httpError(404, "回答が見つかりません。");
    await tx.answer.updateMany({ where: { questionId: id, isBest: true }, data: { isBest: false } });
    if (!answer.isBest) {
      await tx.answer.update({ where: { id: answer.id }, data: { isBest: true } });
      await tx.question.update({ where: { id: id }, data: { isResolved: true } });
    }
  });
  res.redirect(303, "/questions/" + id);
});
module.exports = router;
