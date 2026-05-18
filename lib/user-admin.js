const { hashPassword } = require('./password');

/** 学生是否处于禁用状态（仅 explicit false 为启用，与注册默认 disabled:true 一致） */
function isStudentDisabled(user) {
    if (!user || user.role !== 'student') return false;
    return user.disabled !== false;
}

function sanitizeStudent(user) {
    if (!user) return null;
    return {
        id: user.id,
        username: user.username,
        email: user.email || '',
        role: user.role,
        disabled: isStudentDisabled(user),
        createdAt: user.createdAt || null
    };
}

function listStudents(users) {
    return users
        .filter((u) => u.role === 'student')
        .map(sanitizeStudent)
        .sort((a, b) => {
            const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return tb - ta;
        });
}

function findStudent(users, studentId) {
    const user = users.find((u) => String(u.id) === String(studentId));
    if (!user || user.role !== 'student') return null;
    return user;
}

function validateNewPassword(password) {
    if (typeof password !== 'string' || !password) {
        return { ok: false, message: '请输入新密码' };
    }
    if (password.length < 6) {
        return { ok: false, message: '密码长度至少 6 位' };
    }
    if (password.length > 32) {
        return { ok: false, message: '密码长度不能超过 32 位' };
    }
    return { ok: true, password };
}

function setStudentDisabled(users, studentId, disabled) {
    const idx = users.findIndex((u) => String(u.id) === String(studentId));
    if (idx === -1) return { ok: false, status: 404, message: '学生不存在' };
    if (users[idx].role !== 'student') {
        return { ok: false, status: 403, message: '只能管理学生账号' };
    }
    users[idx] = Object.assign({}, users[idx], { disabled: !!disabled });
    return { ok: true, user: sanitizeStudent(users[idx]) };
}

function resetStudentPassword(users, studentId, plainPassword) {
    const check = validateNewPassword(plainPassword);
    if (!check.ok) return { ok: false, status: 400, message: check.message };
    const idx = users.findIndex((u) => String(u.id) === String(studentId));
    if (idx === -1) return { ok: false, status: 404, message: '学生不存在' };
    if (users[idx].role !== 'student') {
        return { ok: false, status: 403, message: '只能重置学生密码' };
    }
    users[idx] = Object.assign({}, users[idx], { password: hashPassword(check.password) });
    return { ok: true, user: sanitizeStudent(users[idx]) };
}

function deleteStudent(users, studentId) {
    const idx = users.findIndex((u) => String(u.id) === String(studentId));
    if (idx === -1) return { ok: false, status: 404, message: '学生不存在' };
    if (users[idx].role !== 'student') {
        return { ok: false, status: 403, message: '只能删除学生账号' };
    }
    const removed = users.splice(idx, 1)[0];
    return { ok: true, user: sanitizeStudent(removed) };
}

module.exports = {
    isStudentDisabled,
    sanitizeStudent,
    listStudents,
    findStudent,
    validateNewPassword,
    setStudentDisabled,
    resetStudentPassword,
    deleteStudent
};
