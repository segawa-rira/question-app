var express = require("express");
var app = express();

var indexRouter = require("./routes/index");
var questionsRouter = require("./routes/questions");
var answersRouter = require("./routes/answers");

app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: false }));

app.use("/", indexRouter);
app.use("/questions", questionsRouter);
app.use("/", answersRouter);

app.listen(3000, function () {
  console.log("http://localhost:3000");
});