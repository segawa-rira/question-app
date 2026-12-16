var express = require("express");
var router = express.Router();

require("dotenv").config();
var { PrismaClient } = require("@prisma/client");
var prisma = new PrismaClient();

// 質問を保存する
router.post("/", async function (req, res, next) {
  var title = req.body.title;
  var content = req.body.content;
  var name = req.body.name;
  var category = req.body.category;

  if (
    !title || !title.trim() ||
    !content || !content.trim() ||
    !name || !name.trim() ||
    !["授業", "課外活動", "その他"].includes(category)
  ) {
    return res.status(400).send("入力内容を確認してください");
  }

  try {
    await prisma.question.create({
      data: {
        title: title,
        content: content,
        name: name,
        category: category
      }
    });

    res.render("submit", {
      title: title,
      content: content,
      name: name,
      category: category
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("質問を保存できませんでした");
  }
});

// 質問の詳細と回答を表示する
router.get("/:id", async function (req, res, next) {
  var id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(404).send("質問が見つかりません");
  }

  try {
    var question = await prisma.question.findUnique({
      where: {
        id: id
      },
      include: {
        answers: {
          orderBy: {
            createdAt: "asc"
          }
        }
      }
    });

    if (!question) {
      return res.status(404).send("質問が見つかりません");
    }

    res.render("detail", {
      question: question
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("質問を取得できませんでした");
  }
});

// 質問を削除する
router.post("/:id/delete", async function (req, res, next) {
  var id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(404).send("質問が見つかりません");
  }

  try {
    var result = await prisma.question.deleteMany({
      where: {
        id: id
      }
    });

    if (result.count === 0) {
      return res.status(404).send("質問が見つかりません");
    }

    res.redirect("/");
  } catch (error) {
    console.error(error);
    res.status(500).send("質問を削除できませんでした");
  }
});

// 編集画面を表示する
router.get("/:id/edit", async function (req, res, next) {
  var id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(404).send("質問が見つかりません");
  }

  try {
    var question = await prisma.question.findUnique({
      where: {
        id: id
      }
    });

    if (!question) {
      return res.status(404).send("質問が見つかりません");
    }

    res.render("edit", {
      question: question
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("質問を取得できませんでした");
  }
});

// 編集した内容を保存する
router.post("/:id/edit", async function (req, res, next) {
  var id = Number(req.params.id);
  var title = req.body.title;
  var content = req.body.content;
  var category = req.body.category;

  if (!Number.isInteger(id) || id < 1) {
    return res.status(404).send("質問が見つかりません");
  }

  if (
    !title || !title.trim() ||
    !content || !content.trim() ||
    !["授業", "課外活動", "その他"].includes(category)
  ) {
    return res.status(400).send("入力内容を確認してください");
  }

  try {
    var result = await prisma.question.updateMany({
      where: {
        id: id
      },
      data: {
        title: title,
        content: content,
        category: category
      }
    });

    if (result.count === 0) {
      return res.status(404).send("質問が見つかりません");
    }

    res.redirect("/questions/" + id);
  } catch (error) {
    console.error(error);
    res.status(500).send("質問を更新できませんでした");
  }
});

module.exports = router;