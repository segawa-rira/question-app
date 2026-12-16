var express = require("express");
var router = express.Router();
var prisma = require("../lib/prisma");
var helpers = require("../lib/helpers");

router.post("/questions/:id/answers", helpers.requireLogin, async function (req, res, next) {
  var questionId = helpers.getId(req.params.id);
  var content = helpers.text(req.body.content, "回答内容", 10000);
  var user = res.locals.currentUser;
  // 回答と通知を同じトランザクションで保存する。
  await prisma.$transaction(async function (tx) {
    var question = await tx.question.findUnique({ where: { id: questionId } });
    if (!question) throw helpers.httpError(404, "質問が見つかりません。");
    var answer = await tx.answer.create({
      data: { name: user.name, content: content, questionId: questionId, userId: user.id }
    });
    if (question.userId && question.userId !== user.id) {
      await tx.notification.create({
        data: {
          userId: question.userId, answerId: answer.id,
          message: user.name + "さんが「" + question.title + "」に回答しました。"
        }
      });
    }
  });
  res.redirect(303, "/questions/" + questionId);
});

router.post("/answers/:id/delete", helpers.requireLogin, async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var userId = res.locals.currentUser.id;
  var answer = await prisma.answer.findUnique({ where: { id: id } });
  helpers.requireOwner(answer, userId);
  await prisma.answer.deleteMany({ where: { id: id, userId: userId } });
  res.redirect(303, "/questions/" + answer.questionId);
});

router.post("/answers/:id/like", helpers.requireLogin, async function (req, res, next) {
  var id = helpers.getId(req.params.id);
  var userId = res.locals.currentUser.id;
  var questionId = await helpers.transaction(prisma, async function (tx) {
    var answer = await tx.answer.findUnique({ where: { id: id } });
    if (!answer) throw helpers.httpError(404, "回答が見つかりません。");
    var like = await tx.like.findUnique({ where: { userId_answerId: { userId: userId, answerId: id } } });
    if (like) {
      await tx.like.delete({ where: { id: like.id } });
    } else {
      await tx.like.create({ data: { userId: userId, answerId: id } });
    }
    return answer.questionId;
  });
  res.redirect(303, "/questions/" + questionId);
});
module.exports = router;
