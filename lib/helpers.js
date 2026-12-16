var crypto = require("crypto");

function httpError(status, message) {
  var error = new Error(message);
  error.status = status;
  return error;
}

function getId(value) {
  if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value)) {
    throw httpError(404, "指定されたデータが見つかりません。");
  }
  var id = Number(value);
  if (!Number.isSafeInteger(id) || id > 2147483647) {
    throw httpError(404, "指定されたデータが見つかりません。");
  }
  return id;
}

function text(value, label, maxLength) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw httpError(400, label + "を1〜" + maxLength + "文字で入力してください。");
  }
  return value.trim();
}

function questionData(body) {
  var category = body.category;
  if (!["授業", "課外活動", "その他"].includes(category)) {
    throw httpError(400, "カテゴリを選択してください。");
  }
  return {
    title: text(body.title, "タイトル", 150),
    content: text(body.content, "質問内容", 10000),
    category: category
  };
}

function requireLogin(req, res, next) {
  if (!res.locals.currentUser) {
    if (req.method === "GET") return res.redirect("/login");
    return next(httpError(401, "ログインしてください。"));
  }
  next();
}

function requireOwner(item, userId) {
  if (!item) throw httpError(404, "指定されたデータが見つかりません。");
  if (item.userId !== userId) throw httpError(403, "自分の投稿だけを変更できます。");
}

function csrf(req, res, next) {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  res.locals.csrfToken = req.session.csrfToken;
  if (req.method === "POST") {
    var supplied = req.body._csrf;
    var expected = req.session.csrfToken;
    if (typeof supplied !== "string" || Buffer.byteLength(supplied) !== Buffer.byteLength(expected) ||
        !crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) {
      return next(httpError(403, "画面を開き直して、もう一度操作してください。"));
    }
  }
  next();
}

// 同時リクエストでも、いいねやベストアンサーの整合性を保つ。
async function transaction(prisma, callback) {
  for (var attempt = 0; attempt < 4; attempt++) {
    try {
      return await prisma.$transaction(callback, { isolationLevel: "Serializable" });
    } catch (error) {
      if (!["P2034", "P2002"].includes(error.code) || attempt === 3) throw error;
    }
  }
}

module.exports = { httpError, getId, text, questionData, requireLogin, requireOwner, csrf, transaction };
