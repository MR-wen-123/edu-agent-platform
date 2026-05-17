const bcrypt = require('bcrypt');

const BCRYPT_ROUNDS = 10;

function isBcryptHash(value) {
    return typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value);
}

function hashPassword(plain) {
    return bcrypt.hashSync(String(plain), BCRYPT_ROUNDS);
}

function verifyPassword(plain, stored) {
    if (!plain || stored == null) return false;
    if (isBcryptHash(stored)) {
        return bcrypt.compareSync(String(plain), stored);
    }
    return String(plain) === String(stored);
}

/** 将用户列表中的明文密码转为 bcrypt；返回 { users, changed } */
function migrateUserPasswords(users) {
    let changed = false;
    const next = users.map((u) => {
        if (!u || !u.password || isBcryptHash(u.password)) return u;
        changed = true;
        return Object.assign({}, u, { password: hashPassword(u.password) });
    });
    return { users: next, changed };
}

module.exports = {
    hashPassword,
    verifyPassword,
    isBcryptHash,
    migrateUserPasswords
};
