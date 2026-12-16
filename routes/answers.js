var express = require("express");
var router = express.Router();

require("dotenv").config();
var { PrismaClient } = require("@prisma/client");
var prisma = new PrismaClient();

// 回答を保存する
router.post("/questions/:id/answers", async function (req, res, next) {
  var questionId = Number(req.params.id);
  var name = req.body.name;
  var content = req.body.content;

  if (!Number.isInteger(questionId) || questionId < 1) {
    return res.status(404).send("質問が見つかりません");
  }

  if (!name || !name.trim() || !content || !content.trim()) {
    return res.status(400).send("名前と回答内容を入力してください");
  }

  try {
    var question = await prisma.question.findUnique({
      where: {
        id: questionId
      }
    });

    if (!question) {
      return res.status(404).send("質問が見つかりません");
    }

    await prisma.answer.create({
      data: {
        name: name,
        content: content,
        questionId: questionId
      }
    });

    res.redirect("/questions/" + questionId);
  } catch (error) {
    console.error(error);
    res.status(500).send("回答を保存できませんでした");
  }
});

// 回答を削除する
router.post("/answers/:id/delete", async function (req, res, next) {
  var id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(404).send("回答が見つかりません");
  }

  try {
    var answer = await prisma.answer.findUnique({
      where: {
        id: id
      }
    });

    if (!answer) {
      return res.status(404).send("回答が見つかりません");
    }

    await prisma.answer.delete({
      where: {
        id: id
      }
    });

    res.redirect("/questions/" + answer.questionId);
  } catch (error) {
    console.error(error);
    res.status(500).send("回答を削除できませんでした");
  }
});

module.exports = router;