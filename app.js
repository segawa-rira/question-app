var express = require("express");
var path = require("path");
var app = express();

var indexRouter = require("./routes/index");
var questionsRouter = require("./routes/questions");
var answersRouter = require("./routes/answers");

app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

app.use(express.urlencoded({ extended: false }));

app.use("/", indexRouter);
app.use("/questions", questionsRouter);
app.use("/", answersRouter);

// 自分のMacで起動するとき
if (require.main === module) {
  app.listen(3000, function () {
    console.log("http://localhost:3000");
  });
}

// Vercelから使えるようにする
module.exports = app;