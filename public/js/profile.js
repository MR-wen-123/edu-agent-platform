/**
 * 个人设置内嵌页：打开/关闭、加载资料、保存、退出登录
 */
(function (global) {
    var settingsOpen = false;
    var savedState = null;
    var profileConfig = null;
    var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    var EMAIL_DOMAINS = [
        'qq.com', '163.com', '126.com', 'gmail.com', 'outlook.com',
        'hotmail.com', 'sina.com', 'foxmail.com', '139.com', 'icloud.com'
    ];
    var emailSuggestHideTimer = null;

    function getToken() {
        var getUser = global.getUser;
        if (!getUser) return null;
        var user = getUser();
        return user ? user.token : null;
    }

    function apiRoot() {
        var base = global.API_BASE;
        if (typeof base !== 'string' || !base) base = '/api';
        return base.replace(/\/$/, '');
    }

    function profileApiFetch(url, options) {
        options = options || {};
        var headers = { 'Content-Type': 'application/json' };
        var token = getToken();
        if (token) headers.Authorization = token;
        var path = url.charAt(0) === '/' ? url : '/' + url;
        return fetch(apiRoot() + path, Object.assign({}, options, { headers: headers }))
            .then(function (res) {
                return res.json().then(function (data) {
                    if (res.status === 401) {
                        if (global.deleteCookie) global.deleteCookie('user');
                        window.location.href = 'login.html';
                        throw new Error('未登录');
                    }
                    return { ok: res.ok, data: data };
                });
            });
    }

    function showToast(message, type) {
        if (typeof global.showToast === 'function') {
            global.showToast(message, type);
            return;
        }
        var container = document.getElementById('toastContainer');
        if (!container) return;
        var toast = document.createElement('div');
        toast.className = 'toast ' + (type || 'info');
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(function () { toast.classList.add('show'); }, 10);
        setTimeout(function () {
            toast.classList.remove('show');
            setTimeout(function () { toast.remove(); }, 300);
        }, 2800);
    }

    function setVisible(el, visible) {
        if (!el) return;
        el.classList.toggle('hidden', !visible);
    }

    function fillProfileForm(profile) {
        var usernameEl = document.getElementById('profileUsername');
        var usernameText = document.getElementById('profileUsernameText');
        var roleEl = document.getElementById('profileRole');
        var emailEl = document.getElementById('profileEmail');
        if (usernameEl) usernameEl.value = profile.username || '';
        if (usernameText) usernameText.textContent = profile.username || '—';
        if (roleEl) {
            roleEl.textContent = profile.role === 'teacher' ? '教师' : '学生';
        }
        if (emailEl) emailEl.value = profile.email || '';
        setEmailInvalidVisible(false);
        hideEmailSuggestions();
        var cur = document.getElementById('profileCurrentPassword');
        var np = document.getElementById('profileNewPassword');
        var cp = document.getElementById('profileConfirmPassword');
        if (cur) cur.value = '';
        if (np) np.value = '';
        if (cp) cp.value = '';
    }

    function loadProfileForm() {
        return profileApiFetch('/profile').then(function (result) {
            if (result.ok && result.data.success && result.data.profile) {
                fillProfileForm(result.data.profile);
                return result.data.profile;
            }
            if (result.data && result.data.error === '接口不存在') {
                return loadProfileFormFallback();
            }
            throw new Error((result.data && result.data.message) || (result.data && result.data.error) || '加载资料失败');
        });
    }

    function loadProfileFormFallback() {
        return profileApiFetch('/user').then(function (result) {
            if (!result.ok || !result.data.success || !result.data.user) {
                throw new Error('加载资料失败，请刷新页面或重启服务后重试');
            }
            var u = result.data.user;
            fillProfileForm({
                username: u.username,
                role: u.role,
                email: u.email || ''
            });
            return u;
        });
    }

    function deleteUserCookie() {
        if (global.deleteCookie) {
            global.deleteCookie('user');
        } else {
            document.cookie = 'user=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;';
        }
    }

    function logout() {
        deleteUserCookie();
        window.location.href = 'login.html';
    }

    function clearSidebarNavActive() {
        var hadActiveAgent = !!document.querySelector('.sidebar-agent.active');
        document.querySelectorAll('.sidebar .nav-item.active').forEach(function (el) {
            el.classList.remove('active');
        });
        document.querySelectorAll('.sidebar-agent.active').forEach(function (el) {
            el.classList.remove('active');
        });
        if (hadActiveAgent && typeof global.stopChatVoicePlayback === 'function') {
            global.stopChatVoicePlayback();
        }
    }

    function openSettings(config) {
        if (settingsOpen) return;
        config = config || {};
        savedState = typeof config.captureState === 'function' ? config.captureState() : null;

        clearSidebarNavActive();

        if (typeof config.onOpen === 'function') {
            config.onOpen();
        }

        (config.hideWhenOpen || []).forEach(function (sel) {
            document.querySelectorAll(sel).forEach(function (el) {
                el.classList.add('hidden');
            });
        });

        setVisible(document.getElementById('viewSettings'), true);
        if (config.chatMainStack) {
            setVisible(document.getElementById('chatMainStack'), false);
        }

        var settingsBtn = document.getElementById('settingsBtn');
        if (settingsBtn) settingsBtn.classList.add('active');

        if (config.pageTitleEl) {
            var titleEl = document.querySelector(config.pageTitleEl);
            if (titleEl) titleEl.textContent = config.pageTitleOpen || '⚙️ 个人设置';
        }

        settingsOpen = true;
        loadProfileForm().catch(function (err) {
            showToast(err.message, 'error');
        });
    }

    function closeSettings(config, options) {
        options = options || {};
        if (!settingsOpen && !options.force) return;
        config = config || profileConfig || {};

        setVisible(document.getElementById('viewSettings'), false);
        if (config.chatMainStack) {
            setVisible(document.getElementById('chatMainStack'), true);
        }

        var settingsBtn = document.getElementById('settingsBtn');
        if (settingsBtn) settingsBtn.classList.remove('active');

        if (!options.skipRestore) {
            (config.hideWhenOpen || []).forEach(function (sel) {
                document.querySelectorAll(sel).forEach(function (el) {
                    el.classList.remove('hidden');
                });
            });
            if (typeof config.restoreState === 'function' && savedState !== null) {
                config.restoreState(savedState);
            } else if (config.pageTitleEl && config.restoreTitle) {
                var titleEl = document.querySelector(config.pageTitleEl);
                if (titleEl) titleEl.textContent = config.restoreTitle;
            }
        }

        settingsOpen = false;
        savedState = null;
    }

    function getPasswordMismatchHint() {
        return document.getElementById('profilePasswordMismatchHint');
    }

    function setPasswordMismatchVisible(visible) {
        var hint = getPasswordMismatchHint();
        var newEl = document.getElementById('profileNewPassword');
        var confirmEl = document.getElementById('profileConfirmPassword');
        if (hint) hint.classList.toggle('hidden', !visible);
        if (newEl) newEl.classList.toggle('input-error', visible);
        if (confirmEl) confirmEl.classList.toggle('input-error', visible);
    }

    function passwordsMismatch() {
        var newEl = document.getElementById('profileNewPassword');
        var confirmEl = document.getElementById('profileConfirmPassword');
        var np = newEl ? newEl.value : '';
        var cp = confirmEl ? confirmEl.value : '';
        if (!np && !cp) return false;
        return np !== cp;
    }

    function isEmailValid(value) {
        var v = (value || '').trim();
        if (!v) return true;
        return EMAIL_RE.test(v);
    }

    function getEmailInvalidHint() {
        return document.getElementById('profileEmailInvalidHint');
    }

    function setEmailInvalidVisible(visible) {
        var hint = getEmailInvalidHint();
        var emailEl = document.getElementById('profileEmail');
        if (hint) hint.classList.toggle('hidden', !visible);
        if (emailEl) emailEl.classList.toggle('input-error', visible);
    }

    function parseEmailInput(value) {
        var v = (value || '').trim();
        var at = v.indexOf('@');
        if (at === -1) {
            return { local: v, domainPart: '', hasAt: false, full: v };
        }
        return {
            local: v.slice(0, at),
            domainPart: v.slice(at + 1),
            hasAt: true,
            full: v
        };
    }

    function buildEmailSuggestions(value) {
        var parts = parseEmailInput(value);
        if (!parts.local && !parts.hasAt) return [];
        var local = parts.local;
        if (!parts.hasAt) {
            return EMAIL_DOMAINS.map(function (d) { return local + '@' + d; });
        }
        var dp = parts.domainPart.toLowerCase();
        return EMAIL_DOMAINS
            .filter(function (d) { return !dp || d.indexOf(dp) === 0; })
            .map(function (d) { return local + '@' + d; })
            .slice(0, 8);
    }

    function getEmailSuggestList() {
        return document.getElementById('profileEmailSuggest');
    }

    function hideEmailSuggestions() {
        var list = getEmailSuggestList();
        var emailEl = document.getElementById('profileEmail');
        if (list) list.classList.add('hidden');
        if (emailEl) emailEl.setAttribute('aria-expanded', 'false');
    }

    function renderEmailSuggestions(value) {
        var list = getEmailSuggestList();
        var emailEl = document.getElementById('profileEmail');
        if (!list || !emailEl) return;

        var items = buildEmailSuggestions(value);
        if (!items.length || (value || '').trim().indexOf('@') !== -1 && isEmailValid(value)) {
            hideEmailSuggestions();
            return;
        }

        list.innerHTML = items.map(function (item, idx) {
            return '<li role="option" data-email="' + escapeAttr(item) + '" data-idx="' + idx + '">' +
                escapeHtml(item) + '</li>';
        }).join('');
        list.classList.remove('hidden');
        emailEl.setAttribute('aria-expanded', 'true');
    }

    function escapeHtml(str) {
        var d = document.createElement('div');
        d.textContent = str || '';
        return d.innerHTML;
    }

    function escapeAttr(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;');
    }

    function applyEmailSuggestion(email) {
        var emailEl = document.getElementById('profileEmail');
        if (!emailEl) return;
        emailEl.value = email;
        hideEmailSuggestions();
        validateEmailField(false);
        emailEl.focus();
    }

    function validateEmailField(showToastOnError) {
        var emailEl = document.getElementById('profileEmail');
        if (!emailEl) return true;
        var v = emailEl.value.trim();
        if (!v) {
            setEmailInvalidVisible(false);
            return true;
        }
        if (!isEmailValid(v)) {
            setEmailInvalidVisible(true);
            if (showToastOnError) {
                showToast('邮箱格式不正确', 'error');
                emailEl.focus();
            }
            return false;
        }
        setEmailInvalidVisible(false);
        return true;
    }

    function ensureEmailFieldUI() {
        var emailEl = document.getElementById('profileEmail');
        if (!emailEl) return;

        var group = emailEl.closest('.form-group') || emailEl.parentNode;
        if (!group) return;
        group.classList.add('email-field-wrap');

        if (!getEmailInvalidHint()) {
            var hint = document.createElement('p');
            hint.id = 'profileEmailInvalidHint';
            hint.className = 'profile-field-error hidden';
            hint.setAttribute('role', 'alert');
            hint.textContent = '邮箱格式不正确';
            group.appendChild(hint);
        }

        if (!getEmailSuggestList()) {
            var list = document.createElement('ul');
            list.id = 'profileEmailSuggest';
            list.className = 'email-suggest-list hidden';
            list.setAttribute('role', 'listbox');
            group.appendChild(list);
            emailEl.setAttribute('role', 'combobox');
            emailEl.setAttribute('aria-autocomplete', 'list');
            emailEl.setAttribute('aria-expanded', 'false');
            emailEl.setAttribute('aria-controls', 'profileEmailSuggest');
        }

        emailEl.setAttribute('autocomplete', 'email');
        emailEl.setAttribute('inputmode', 'email');
        emailEl.setAttribute('spellcheck', 'false');
        if (emailEl.getAttribute('type') === 'email') {
            emailEl.setAttribute('type', 'text');
        }
    }

    function bindEmailFieldListeners() {
        var emailEl = document.getElementById('profileEmail');
        var list = getEmailSuggestList();
        if (!emailEl || emailEl.dataset.emailBound === '1') return;
        emailEl.dataset.emailBound = '1';

        emailEl.addEventListener('input', function () {
            validateEmailField(false);
            renderEmailSuggestions(emailEl.value);
        });

        emailEl.addEventListener('focus', function () {
            renderEmailSuggestions(emailEl.value);
        });

        emailEl.addEventListener('blur', function () {
            clearTimeout(emailSuggestHideTimer);
            emailSuggestHideTimer = setTimeout(function () {
                hideEmailSuggestions();
                validateEmailField(false);
            }, 180);
        });

        emailEl.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                hideEmailSuggestions();
                return;
            }
            var listEl = getEmailSuggestList();
            if (!listEl || listEl.classList.contains('hidden')) return;
            var first = listEl.querySelector('li[role="option"]');
            if (e.key === 'Enter' && first) {
                e.preventDefault();
                applyEmailSuggestion(first.getAttribute('data-email'));
            }
        });

        if (list) {
            list.addEventListener('mousedown', function (e) {
                var item = e.target.closest('li[role="option"]');
                if (!item) return;
                e.preventDefault();
                applyEmailSuggestion(item.getAttribute('data-email'));
            });
        }
    }

    function validateProfileForm() {
        var curEl = document.getElementById('profileCurrentPassword');
        if (!curEl || !curEl.value) {
            showToast('请输入当前密码以确认身份', 'error');
            if (curEl) curEl.focus();
            return false;
        }
        if (!validateEmailField(true)) {
            return false;
        }
        if (passwordsMismatch()) {
            setPasswordMismatchVisible(true);
            showToast('两次输入的新密码不一致', 'error');
            var confirmEl = document.getElementById('profileConfirmPassword');
            if (confirmEl) confirmEl.focus();
            return false;
        }
        setPasswordMismatchVisible(false);
        return true;
    }

    function ensurePasswordMismatchHint() {
        if (getPasswordMismatchHint()) return;
        var confirmEl = document.getElementById('profileConfirmPassword');
        if (!confirmEl || !confirmEl.parentNode) return;
        var hint = document.createElement('p');
        hint.id = 'profilePasswordMismatchHint';
        hint.className = 'profile-field-error hidden';
        hint.setAttribute('role', 'alert');
        hint.textContent = '两次输入的新密码不一致';
        confirmEl.parentNode.appendChild(hint);
    }

    function bindPasswordMatchListeners() {
        var newEl = document.getElementById('profileNewPassword');
        var confirmEl = document.getElementById('profileConfirmPassword');
        function onPwdInput() {
            if (passwordsMismatch()) {
                setPasswordMismatchVisible(true);
            } else {
                setPasswordMismatchVisible(false);
            }
        }
        if (newEl) newEl.addEventListener('input', onPwdInput);
        if (confirmEl) confirmEl.addEventListener('input', onPwdInput);
    }

    function saveProfile() {
        if (!validateProfileForm()) {
            return Promise.reject(new Error('validation'));
        }
        var emailEl = document.getElementById('profileEmail');
        var curEl = document.getElementById('profileCurrentPassword');
        var newEl = document.getElementById('profileNewPassword');
        var confirmEl = document.getElementById('profileConfirmPassword');
        var body = {
            email: emailEl ? emailEl.value.trim() : '',
            currentPassword: curEl ? curEl.value : '',
            newPassword: newEl ? newEl.value : '',
            confirmPassword: confirmEl ? confirmEl.value : ''
        };

        return profileApiFetch('/profile', {
            method: 'PATCH',
            body: JSON.stringify(body)
        }).then(function (result) {
            var data = result.data;
            if (!result.ok || !data.success) {
                if (data.error === '接口不存在') {
                    throw new Error('保存失败：服务未加载个人设置接口，请重启 node server.js 后重试');
                }
                throw new Error(data.message || data.error || '保存失败');
            }
            showToast(data.message || '已保存', 'success');
            fillProfileForm(data.profile);
            if (curEl) curEl.value = '';
            if (newEl) newEl.value = '';
            if (confirmEl) confirmEl.value = '';
        });
    }

    function initProfileSettings(config) {
        config = config || {};
        profileConfig = config;
        var settingsBtn = document.getElementById('settingsBtn');
        var form = document.getElementById('profileForm');
        var logoutBtn = document.getElementById('logoutBtn');

        if (!settingsBtn || !document.getElementById('viewSettings')) return;

        settingsBtn.addEventListener('click', function () {
            if (settingsOpen) {
                closeSettings(config);
            } else {
                openSettings(config);
            }
        });

        if (form) {
            form.setAttribute('novalidate', 'novalidate');
            ensurePasswordMismatchHint();
            ensureEmailFieldUI();
            bindEmailFieldListeners();
            bindPasswordMatchListeners();
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                var saveBtn = document.getElementById('saveProfileBtn');
                if (saveBtn) saveBtn.disabled = true;
                saveProfile()
                    .catch(function (err) {
                        if (err && err.message !== 'validation') {
                            showToast(err.message, 'error');
                        }
                    })
                    .finally(function () {
                        if (saveBtn) saveBtn.disabled = false;
                    });
            });
        }

        if (logoutBtn) {
            logoutBtn.addEventListener('click', logout);
        }
    }

    global.initProfileSettings = initProfileSettings;
    global.openProfileSettings = function (config) { openSettings(config || profileConfig || {}); };
    global.closeProfileSettings = function (options) { closeSettings(profileConfig, options || {}); };
    global.isProfileSettingsOpen = function () { return settingsOpen; };
})(typeof window !== 'undefined' ? window : this);
