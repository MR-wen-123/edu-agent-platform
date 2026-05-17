const { hashPassword, verifyPassword } = require('./password');
const { validateNewPassword } = require('./user-admin');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeProfile(user) {
    if (!user) return null;
    return {
        id: user.id,
        username: user.username,
        role: user.role,
        email: user.email || ''
    };
}

function updateOwnProfile(users, userId, body) {
    const idx = users.findIndex((u) => String(u.id) === String(userId));
    if (idx === -1) {
        return { ok: false, status: 404, message: '用户不存在' };
    }

    const user = users[idx];
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    if (!currentPassword) {
        return { ok: false, status: 400, message: '请输入当前密码以确认身份' };
    }
    if (!verifyPassword(currentPassword, user.password)) {
        return { ok: false, status: 400, message: '当前密码不正确' };
    }

    const email = typeof body.email === 'string' ? body.email.trim() : undefined;
    if (email !== undefined) {
        if (email && !EMAIL_RE.test(email)) {
            return { ok: false, status: 400, message: '邮箱格式不正确' };
        }
        users[idx] = Object.assign({}, users[idx], { email: email || '' });
    }

    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (newPassword || confirmPassword) {
        if (!newPassword) {
            return { ok: false, status: 400, message: '请输入新密码' };
        }
        const check = validateNewPassword(newPassword);
        if (!check.ok) {
            return { ok: false, status: 400, message: check.message };
        }
        if (newPassword !== confirmPassword) {
            return { ok: false, status: 400, message: '两次输入的新密码不一致' };
        }
        if (verifyPassword(newPassword, user.password)) {
            return { ok: false, status: 400, message: '新密码不能与当前密码相同' };
        }
        users[idx] = Object.assign({}, users[idx], { password: hashPassword(newPassword) });
    }

    return { ok: true, user: sanitizeProfile(users[idx]) };
}

module.exports = {
    sanitizeProfile,
    updateOwnProfile
};
