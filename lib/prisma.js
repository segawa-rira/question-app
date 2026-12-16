var { PrismaClient } = require("@prisma/client");

// どのルーターファイルからも、同じPrisma Clientを使う。
var prisma = new PrismaClient();
module.exports = prisma;
