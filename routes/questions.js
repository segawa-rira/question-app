var express = require("express");
var router = express.Router();
var prisma = require("../lib/prisma");
var helpers = require("../lib/helpers");

// 【動画① 登録】フォームの入力を受け取り、質問をDBに保存する。
router.post("/", helpers.requireLogin, async function (req, res, next) {
  var data = helpers.questionData(req.body);
  data.name = res.locals.currentUser.name;
  data.userId = res.locals.currentUser.id;
  var question = await prisma.question.create({ data: data });
  res.redirect(303, "/questions/" + question.id);
});

// 【動画② 編集画面】今の質問内容をフォームに表示する。
router.get("/:id/edit", helpers.requireLogin, async function (req, res, next) {
  var question = await prisma.question.findUnique({ where: { id: helpers.getId(req.params.id) } });
  helpers.requireOwner(question, res.locals.currentUser.id);
  res.render("edit", { question: question });
});

// 【動画③ 更新】質問IDと投稿者IDで対象を特定し、変更を保存する。
router.post("/:id/edit", helpers.requireLogin, async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var userId = res.locals.currentUser.id;
  var question = await prisma.question.findUnique({ where: { id: id } });
  helpers.requireOwner(question, userId);
  var data = helpers.questionData(req.body);
  await prisma.question.updateMany({ where: { id: id, userId: userId }, data: data });
  res.redirect(303, "/questions/" + id);
});

// 【動画④ 削除】本人の質問を削除する。関連する回答もDBの設定で削除される。
router.post("/:id/delete", helpers.requireLogin, async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var userId = res.locals.currentUser.id;
  var question = await prisma.question.findUnique({ where: { id: id } });
  helpers.requireOwner(question, userId);
  await prisma.question.deleteMany({ where: { id: id, userId: userId } });
  res.redirect(303, "/");
});

// 【詳細表示】質問と、その質問への回答を取得する。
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

// 以下は発展機能（解決状態・ベストアンサー）。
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
