var express = require("express");
var router = express.Router();
var prisma = require("../lib/prisma");

// キーワード・カテゴリ・解決状態で絞り、回答件数でも並べ替える。
router.get("/", async function (req, res, next) {
  var keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim().slice(0, 200) : "";
  var category = res.locals.categories.includes(req.query.category) ? req.query.category : "";
  var status = ["resolved", "unresolved"].includes(req.query.status) ? req.query.status : "";
  var sort = req.query.sort === "answers" ? "answers" : "newest";
  var conditions = {};
  if (keyword) {
    // %と_も通常の文字として検索する。
    var search = keyword.replace(/[\\%_]/g, "\\$&");
    conditions.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { content: { contains: search, mode: "insensitive" } }
    ];
  }
  if (category) conditions.category = category;
  if (status) conditions.isResolved = status === "resolved";
  var orderBy = sort === "answers" ?
    [{ answers: { _count: "desc" } }, { createdAt: "desc" }, { id: "desc" }] :
    [{ createdAt: "desc" }, { id: "desc" }];
  var questions = await prisma.question.findMany({
    where: conditions, orderBy: orderBy,
    include: { _count: { select: { answers: true } } }
  });
  res.render("index", { title: "授業質問サイト", questions, keyword, category, status, sort });
});
module.exports = router;
