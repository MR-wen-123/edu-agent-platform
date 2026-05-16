const API_BASE = '/api';

function showError(message) {
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.textContent = message;
    errorDiv.classList.add('show');
    setTimeout(() => {
        errorDiv.classList.remove('show');
    }, 3000);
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

    if (username.length < 3 || username.length > 20) {
        showError('用户名长度必须在3-20字符之间');
        return false;
    }

    if (password.length < 6) {
        showError('密码长度至少6位');
        return false;
    }

    if (password !== confirmPassword) {
        showError('两次输入的密码不一致');
        return false;
    }

    if (!document.getElementById('agreeTerms').checked) {
        showError('请阅读并同意服务条款');
        return false;
    }

    return true;
}

async function registerUser() {
    if (!validateForm()) {
        return;
    }

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const email = document.getElementById('email').value.trim();

    try {
        const response = await fetch(`${API_BASE}/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: username,
                password: password,
                confirmPassword: password,
                email: email
            })
        });

        const data = await response.json();

        if (data.success) {
            alert('注册成功！即将跳转到登录页面');
            window.location.href = 'login.html';
        } else {
            showError(data.message || '注册失败，请稍后重试');
        }
    } catch (error) {
        console.error('注册请求失败:', error);
        showError('网络连接失败，请检查网络后重试');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('registerForm');
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await registerUser();
    });

    // 点击弹窗外部关闭弹窗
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

    // 点击ESC键关闭弹窗
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.getElementById('termsModal').classList.add('hidden');
            document.getElementById('privacyModal').classList.add('hidden');
        }
    });
});