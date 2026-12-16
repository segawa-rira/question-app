var express = require("express");
var router = express.Router();

require("dotenv").config();
var { PrismaClient } = require("@prisma/client");
var prisma = new PrismaClient();

// 質問の一覧・検索
router.get("/", async function (req, res, next) {
  var keyword = req.query.keyword || "";
  var category = req.query.category || "";

  var conditions = {};

  if (keyword !== "") {
    conditions.OR = [
      {
        title: {
          contains: keyword,
          mode: "insensitive"
        }
      },
      {
        content: {
          contains: keyword,
          mode: "insensitive"
        }
      }
    ];
  }

  if (category !== "") {
    conditions.category = category;
  }

  try {
    var questions = await prisma.question.findMany({
      where: conditions,
      orderBy: {
        createdAt: "desc"
      }
    });

    res.render("index", {
      title: "授業質問サイト",
      questions: questions,
      keyword: keyword,
      category: category
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("質問を取得できませんでした");
  }
});

module.exports = router;