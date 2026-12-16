var express = require("express");
var router = express.Router();
var prisma = require("../lib/prisma");
var helpers = require("../lib/helpers");

// 質問を登録する
router.post("/", async function (req, res, next) {
  // 1. ログインしているか確認する
  if (!res.locals.currentUser) {
    return res.status(401).send("ログインしてください");
  }

  // 2. フォームの入力を受け取る
  var title = req.body.title;
  var content = req.body.content;
  var category = req.body.category;
  var name = res.locals.currentUser.name;
  var userId = res.locals.currentUser.id;

  // 3. 空欄や文字数、カテゴリを確認する
  if (typeof title !== "string" || !title.trim() || title.trim().length > 150) {
    return res.status(400).send("タイトルを1〜150文字で入力してください");
  }
  if (typeof content !== "string" || !content.trim() || content.trim().length > 10000) {
    return res.status(400).send("質問内容を1〜10000文字で入力してください");
  }
  if (!["授業", "課外活動", "その他"].includes(category)) {
    return res.status(400).send("カテゴリを選択してください");
  }

  // 4. データベースに保存する
  var question = await prisma.question.create({
    data: {
      title: title.trim(),
      content: content.trim(),
      category: category,
      name: name,
      userId: userId
    }
  });

  // 5. 保存した質問の詳細ページへ移動する
  res.redirect(303, "/questions/" + question.id);
});

// 編集画面を表示する
router.get("/:id/edit", async function (req, res, next) {
  if (!res.locals.currentUser) {
    return res.redirect("/login");
  }

  var id = Number(req.params.id);
  var userId = res.locals.currentUser.id;
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(404).send("質問が見つかりません");
  }

  var question = await prisma.question.findUnique({
    where: { id: id }
  });
  if (!question) {
    return res.status(404).send("質問が見つかりません");
  }
  if (question.userId !== userId) {
    return res.status(403).send("自分の質問だけを編集できます");
  }

  res.render("edit", { question: question });
});

// 質問を更新する
router.post("/:id/edit", async function (req, res, next) {
  if (!res.locals.currentUser) {
    return res.status(401).send("ログインしてください");
  }

  // 1. URLから質問の番号、フォームから変更内容を受け取る
  var id = Number(req.params.id);
  var userId = res.locals.currentUser.id;
  var title = req.body.title;
  var content = req.body.content;
  var category = req.body.category;

  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(404).send("質問が見つかりません");
  }

  // 2. 質問を取得し、自分の投稿か確認する
  var question = await prisma.question.findUnique({
    where: { id: id }
  });
  if (!question) {
    return res.status(404).send("質問が見つかりません");
  }
  if (question.userId !== userId) {
    return res.status(403).send("自分の質問だけを編集できます");
  }

  // 3. 変更後の入力を確認する
  if (typeof title !== "string" || !title.trim() || title.trim().length > 150) {
    return res.status(400).send("タイトルを1〜150文字で入力してください");
  }
  if (typeof content !== "string" || !content.trim() || content.trim().length > 10000) {
    return res.status(400).send("質問内容を1〜10000文字で入力してください");
  }
  if (!["授業", "課外活動", "その他"].includes(category)) {
    return res.status(400).send("カテゴリを選択してください");
  }

  // 4. whereで対象を指定し、dataの内容に書き換える
  await prisma.question.updateMany({
    where: {
      id: id,
      userId: userId
    },
    data: {
      title: title.trim(),
      content: content.trim(),
      category: category
    }
  });

  res.redirect(303, "/questions/" + id);
});

// 質問を削除する
router.post("/:id/delete", async function (req, res, next) {
  if (!res.locals.currentUser) {
    return res.status(401).send("ログインしてください");
  }

  // 1. URLから、削除する質問の番号を受け取る
  var id = Number(req.params.id);
  var userId = res.locals.currentUser.id;
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(404).send("質問が見つかりません");
  }

  // 2. 質問を取得し、自分の投稿か確認する
  var question = await prisma.question.findUnique({
    where: { id: id }
  });
  if (!question) {
    return res.status(404).send("質問が見つかりません");
  }
  if (question.userId !== userId) {
    return res.status(403).send("自分の質問だけを削除できます");
  }

  // 3. 指定した質問を削除する（回答もDBの設定で削除される）
  await prisma.question.deleteMany({
    where: {
      id: id,
      userId: userId
    }
  });

  // 4. 一覧に戻る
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
