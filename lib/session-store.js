var session = require("express-session");

// express-sessionの保存先をPrismaで実装する。
class PrismaSessionStore extends session.Store {
  constructor(prisma) {
    super();
    this.prisma = prisma;
  }

  get(id, callback) {
    this.prisma.session.findUnique({ where: { id: id } }).then(function (record) {
      if (!record || record.expiresAt <= new Date()) return callback(null, null);
      callback(null, JSON.parse(record.data));
    }).catch(callback);
  }

  set(id, data, callback) {
    var expiresAt = data.cookie.expires ? new Date(data.cookie.expires) : new Date(Date.now() + 86400000);
    var values = { data: JSON.stringify(data), expiresAt: expiresAt };
    this.prisma.session.upsert({
      where: { id: id }, create: { id: id, ...values }, update: values
    }).then(function () { callback(null); }).catch(callback);
  }

  destroy(id, callback) {
    this.prisma.session.deleteMany({ where: { id: id } })
      .then(function () { callback(null); }).catch(callback);
  }

  touch(id, data, callback) {
    var expiresAt = data.cookie.expires ? new Date(data.cookie.expires) : new Date(Date.now() + 86400000);
    this.prisma.session.updateMany({ where: { id: id }, data: { expiresAt: expiresAt } })
      .then(function () { callback(null); }).catch(callback);
  }
}

module.exports = PrismaSessionStore;
