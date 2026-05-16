const API_BASE = '/api';
const USERNAME_RE = /^[\w\u4e00-\u9fa5]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let usernameCheckTimer = null;
let lastCheckedUsername = '';
let usernameAvailable = false;

function showMessage(message, type) {
    const errorDiv = document.getElementById('errorMessage');
    const successDiv = document.getElementById('successMessage');
    errorDiv.classList.remove('show');
    successDiv.classList.remove('show');

    if (type === 'success') {
        successDiv.textContent = message;
        successDiv.classList.add('show');
    } else {
        errorDiv.textContent = message;
        errorDiv.classList.add('show');
    }
}

function showError(message) {
    showMessage(message, 'error');
}

function showSuccess(message) {
    showMessage(message, 'success');
}

function setFieldHint(fieldId, text, state) {
    const el = document.getElementById(fieldId);
    if (!el) return;
    el.textContent = text || '';
    el.className = 'field-hint' + (state ? ' ' + state : '');
}

function setSubmitLoading(loading) {
    const btn = document.getElementById('submitBtn');
    if (!btn) return;
    btn.disabled = loading;
    btn.textContent = loading ? '注册中...' : '✅ 完成注册';
}

function showTerms() {
    document.getElementById('termsModal').classList.remove('hidden');
}

function showPrivacy() {
    document.getElementById('privacyModal').classList.remove('hidden');
}

function validateForm() {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const email = document.getElementById('email').value.trim();

    if (!username) {
        showError('请输入用户名');
        return false;
    }
    if (username.length < 3 || username.length > 20) {
        showError('用户名长度必须在3-20字符之间');
        return false;
    }
    if (!USERNAME_RE.test(username)) {
        showError('用户名仅支持中文、字母、数字和下划线');
        return false;
    }
    if (lastCheckedUsername !== username || !usernameAvailable) {
        showError('请等待用户名可用性检查完成，或更换用户名');
        return false;
    }
    if (email && !EMAIL_RE.test(email)) {
        showError('邮箱格式不正确');
        return false;
    }
    if (password.length < 6) {
        showError('密码长度至少6位');
        return false;
    }
    if (password.length > 32) {
        showError('密码长度不能超过32位');
        return false;
    }
    if (password !== confirmPassword) {
        showError('两次输入的密码不一致');
        return false;
    }
    if (!document.getElementById('agreeTerms').checked) {
        showError('请阅读并同意服务条款和隐私政策');
        return false;
    }

    return true;
}

async function checkUsernameAvailability(username) {
    if (!username) {
        setFieldHint('usernameHint', '', '');
        usernameAvailable = false;
        lastCheckedUsername = '';
        return;
    }

    if (username.length < 3 || username.length > 20) {
        setFieldHint('usernameHint', '用户名长度必须在3-20字符之间', 'invalid');
        usernameAvailable = false;
        lastCheckedUsername = username;
        return;
    }
    if (!USERNAME_RE.test(username)) {
        setFieldHint('usernameHint', '仅支持中文、字母、数字和下划线', 'invalid');
        usernameAvailable = false;
        lastCheckedUsername = username;
        return;
    }

    setFieldHint('usernameHint', '正在检查用户名...', 'checking');

    try {
        const response = await fetch(
            `${API_BASE}/register/check-username?username=${encodeURIComponent(username)}`
        );
        const data = await response.json();
        lastCheckedUsername = username;
        usernameAvailable = !!data.available;
        setFieldHint(
            'usernameHint',
            data.message || (data.available ? '用户名可用' : '用户名不可用'),
            data.available ? 'valid' : 'invalid'
        );
    } catch (err) {
        console.error('用户名检查失败:', err);
        setFieldHint('usernameHint', '无法检查用户名，提交时将再次验证', 'checking');
        usernameAvailable = false;
        lastCheckedUsername = '';
    }
}

function scheduleUsernameCheck() {
    const username = document.getElementById('username').value.trim();
    clearTimeout(usernameCheckTimer);
    usernameCheckTimer = setTimeout(() => checkUsernameAvailability(username), 400);
}

function validatePasswordMatch() {
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    if (!confirmPassword) {
        setFieldHint('confirmHint', '', '');
        return;
    }
    if (password !== confirmPassword) {
        setFieldHint('confirmHint', '两次输入的密码不一致', 'invalid');
    } else {
        setFieldHint('confirmHint', '密码一致', 'valid');
    }
}

async function registerUser() {
    const username = document.getElementById('username').value.trim();
    if (lastCheckedUsername !== username) {
        await checkUsernameAvailability(username);
    }
    if (!validateForm()) {
        return;
    }

    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const email = document.getElementById('email').value.trim();

    setSubmitLoading(true);
    document.getElementById('errorMessage').classList.remove('show');
    document.getElementById('successMessage').classList.remove('show');

    try {
        const response = await fetch(`${API_BASE}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username,
                password,
                confirmPassword,
                email
            })
        });

        const data = await response.json();

        if (data.success) {
            showSuccess(data.message || '注册成功，即将跳转到登录页...');
            const params = new URLSearchParams({
                registered: '1',
                username: username,
                role: 'student'
            });
            setTimeout(() => {
                window.location.href = `login.html?${params.toString()}`;
            }, 1200);
        } else {
            showError(data.message || '注册失败，请稍后重试');
            setSubmitLoading(false);
        }
    } catch (error) {
        console.error('注册请求失败:', error);
        showError('网络连接失败，请检查网络后重试');
        setSubmitLoading(false);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('registerForm');
    const usernameInput = document.getElementById('username');

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await registerUser();
    });

    usernameInput.addEventListener('input', scheduleUsernameCheck);
    usernameInput.addEventListener('blur', () => {
        clearTimeout(usernameCheckTimer);
        checkUsernameAvailability(usernameInput.value.trim());
    });

    document.getElementById('password').addEventListener('input', validatePasswordMatch);
    document.getElementById('confirmPassword').addEventListener('input', validatePasswordMatch);

    document.getElementById('termsModal').addEventListener('click', (e) => {
        if (e.target.id === 'termsModal') {
            document.getElementById('termsModal').classList.add('hidden');
        }
    });

    document.getElementById('privacyModal').addEventListener('click', (e) => {
        if (e.target.id === 'privacyModal') {
            document.getElementById('privacyModal').classList.add('hidden');
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.getElementById('termsModal').classList.add('hidden');
            document.getElementById('privacyModal').classList.add('hidden');
        }
    });
});
