/* ===== API 基础路径 ===== */
const API_BASE = '/api';

function showError(message) {
    const errorDiv = document.getElementById('errorMessage');
    const successDiv = document.getElementById('successMessage');
    if (successDiv) successDiv.classList.remove('show');
    errorDiv.textContent = message;
    errorDiv.classList.add('show');
}

function showSuccess(message) {
    const errorDiv = document.getElementById('errorMessage');
    const successDiv = document.getElementById('successMessage');
    if (!successDiv) return;
    if (errorDiv) errorDiv.classList.remove('show');
    successDiv.textContent = message;
    successDiv.classList.add('show');
}

/* ===== 设置 Cookie ===== */
function setCookie(name, value, days) {
    var date = new Date();
    date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
    var expires = "expires=" + date.toUTCString();
    document.cookie = name + "=" + encodeURIComponent(JSON.stringify(value)) + ";" + expires + ";path=/";
}

/* ===== 读取 Cookie ===== */
function getCookie(name) {
    var value = "; " + document.cookie;
    var parts = value.split("; " + name + "=");
    if (parts.length === 2) {
        var cookieValue = parts.pop().split(";").shift();
        try {
            return JSON.parse(decodeURIComponent(cookieValue));
        } catch (e) {
            return null;
        }
    }
    return null;
}

/* ===== 删除 Cookie ===== */
function deleteCookie(name) {
    document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;";
}

/* ===== 保存用户信息到 Cookie ===== */
function saveUserInfo(user) {
    setCookie('user', user, 1);
}

/* ===== 从 Cookie 获取已存储的用户信息 ===== */
function getStoredUser() {
    return getCookie('user');
}

/* ===== 页面加载完成后初始化交互逻辑 ===== */
document.addEventListener('DOMContentLoaded', function () {
    var roleTabs = document.querySelectorAll('.role-tab');
    var roleInput = document.getElementById('role');
    var loginForm = document.getElementById('loginForm');
    var errorMessage = document.getElementById('errorMessage');
    var params = new URLSearchParams(window.location.search);

    if (params.get('registered') === '1') {
        var registeredUser = params.get('username') || '';
        showSuccess('注册成功！账号待教师启用后方可登录' + (registeredUser ? '（用户名：' + registeredUser + '）' : ''));
        if (registeredUser) {
            document.getElementById('username').value = registeredUser;
        }
        var studentTab = document.querySelector('.role-tab[data-role="student"]');
        if (studentTab) {
            roleTabs.forEach(function (t) { t.classList.remove('active'); });
            studentTab.classList.add('active');
            roleInput.value = 'student';
        }
        if (window.history.replaceState) {
            window.history.replaceState({}, document.title, 'login.html');
        }
    }

    /* ===== 角色选项卡切换 ===== */
    roleTabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            roleTabs.forEach(function (t) { t.classList.remove('active'); });
            tab.classList.add('active');
            roleInput.value = tab.dataset.role;
            errorMessage.classList.remove('show');
        });
    });

    /* ===== 登录表单提交处理 ===== */
    loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();

        var username = document.getElementById('username').value.trim();
        var password = document.getElementById('password').value;
        var role = document.getElementById('role').value;
        var rememberMe = document.getElementById('rememberMe');
        var rememberMeChecked = rememberMe ? rememberMe.checked : false;

        if (!username || !password) {
            showError('请填写用户名和密码');
            return;
        }

        try {
            var response = await fetch(API_BASE + '/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: username, password: password, role: role })
            });

            var data = await response.json();

            if (data.success) {
                var user = {
                    id: data.userId,
                    username: username,
                    role: role,
                    token: data.token
                };

                saveUserInfo(user);
                console.log('登录成功，设置的Cookie:', document.cookie);

                if (role === 'teacher') {
                    window.location.href = 'index.html';
                } else {
                    window.location.href = 'chat.html?agentId=1';
                }
            } else {
                showError(data.message || '登录失败');
            }
        } catch (error) {
            console.error('登录请求失败:', error);
            showError('网络连接失败，请稍后重试');
        }
    });

    /* ===== 注册按钮点击（如果页面中存在） ===== */
    var goRegister = document.getElementById('goRegister');
    if (goRegister) {
        goRegister.addEventListener('click', function (e) {
            e.preventDefault();
            alert('注册功能即将上线，敬请期待！');
        });
    }

    /* ===== 微信登录按钮（如果页面中存在） ===== */
    var wechatBtn = document.querySelector('.social-btn.wechat');
    if (wechatBtn) {
        wechatBtn.addEventListener('click', function () {
            alert('微信登录功能即将上线！');
        });
    }

    /* ===== QQ登录按钮（如果页面中存在） ===== */
    var qqBtn = document.querySelector('.social-btn.qq');
    if (qqBtn) {
        qqBtn.addEventListener('click', function () {
            alert('QQ登录功能即将上线！');
        });
    }

    /* ===== 忘记密码链接（如果页面中存在） ===== */
    var forgotLink = document.querySelector('.forgot-link');
    if (forgotLink) {
        forgotLink.addEventListener('click', function (e) {
            e.preventDefault();
            alert('忘记密码功能即将上线！');
        });
    }
});