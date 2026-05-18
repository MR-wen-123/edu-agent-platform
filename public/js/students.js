var API_BASE = '/api';
var allStudents = [];
var filteredStudents = [];
var tablePage = 1;
var tablePageSize = 15;
var pendingToggle = null;
var pendingDelete = null;
var resetTargetId = null;

function getCookie(name) {
    var value = '; ' + document.cookie;
    var parts = value.split('; ' + name + '=');
    if (parts.length === 2) {
        try {
            return JSON.parse(decodeURIComponent(parts.pop().split(';').shift()));
        } catch (e) {
            return null;
        }
    }
    return null;
}

function getUser() {
    return getCookie('user');
}

function getToken() {
    var user = getUser();
    return user ? user.token : null;
}

function showToast(message, type) {
    type = type || 'info';
    var container = document.getElementById('toastContainer');
    if (!container) return;
    var toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function() { toast.classList.add('show'); }, 10);
    setTimeout(function() {
        toast.classList.remove('show');
        setTimeout(function() { toast.remove(); }, 300);
    }, 2800);
}

async function apiFetch(url, options) {
    options = options || {};
    var headers = { 'Content-Type': 'application/json' };
    var token = getToken();
    if (token) headers.Authorization = token;
    var res = await fetch(API_BASE + url, Object.assign({}, options, { headers: headers }));
    if (res.status === 401) {
        window.location.href = 'login.html';
        throw new Error('未登录');
    }
    var data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || '请求失败');
    return data;
}

function escapeHtml(str) {
    var d = document.createElement('div');
    d.textContent = str || '';
    return d.innerHTML;
}

function formatCreatedAt(iso) {
    if (!iso) return '—';
    try {
        var d = new Date(iso);
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0') + ' ' +
            String(d.getHours()).padStart(2, '0') + ':' +
            String(d.getMinutes()).padStart(2, '0');
    } catch (e) {
        return iso;
    }
}

function isStudentDisabled(s) {
    return s && s.disabled !== false;
}

function getSearchQuery() {
    var el = document.getElementById('studentSearch');
    return el ? el.value.trim().toLowerCase() : '';
}

function applyFilter() {
    var q = getSearchQuery();
    if (!q) {
        filteredStudents = allStudents.slice();
        return;
    }
    filteredStudents = allStudents.filter(function(s) {
        return (s.username || '').toLowerCase().indexOf(q) !== -1 ||
            (s.email || '').toLowerCase().indexOf(q) !== -1 ||
            String(s.id).indexOf(q) !== -1;
    });
}

function getPageCount(total) {
    return Math.max(1, Math.ceil(total / tablePageSize) || 1);
}

function clampPage(total) {
    var pages = getPageCount(total);
    if (tablePage > pages) tablePage = pages;
    if (tablePage < 1) tablePage = 1;
    return pages;
}

function goStudentsPage(page) {
    var total = filteredStudents.length;
    var pages = getPageCount(total);
    tablePage = Math.max(1, Math.min(parseInt(page, 10) || 1, pages));
    renderTable();
}

function renderPagination(total, pages) {
    var bar = document.getElementById('studentsPagination');
    var info = document.getElementById('paginationInfo');
    var indicator = document.getElementById('pageIndicator');
    var prevBtn = document.getElementById('prevPageBtn');
    var nextBtn = document.getElementById('nextPageBtn');
    var jumpInput = document.getElementById('studentsPageJumpInput');
    if (!bar) return;
    if (!total) {
        bar.classList.add('hidden');
        return;
    }
    bar.classList.remove('hidden');
    var start = (tablePage - 1) * tablePageSize + 1;
    var end = Math.min(tablePage * tablePageSize, total);
    if (info) info.textContent = '第 ' + start + '–' + end + ' 条，共 ' + total + ' 人';
    if (indicator) indicator.textContent = tablePage + ' / ' + pages;
    if (prevBtn) prevBtn.disabled = tablePage <= 1;
    if (nextBtn) nextBtn.disabled = tablePage >= pages;
    if (jumpInput) {
        jumpInput.max = String(pages);
        jumpInput.value = String(tablePage);
    }
}

function renderTable() {
    var tbody = document.getElementById('studentsTableBody');
    var countEl = document.getElementById('studentCount');
    if (!tbody) return;

    applyFilter();
    var total = filteredStudents.length;
    if (countEl) countEl.textContent = total;
    var pages = clampPage(total);

    if (!total) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">暂无学生数据</td></tr>';
        renderPagination(0, 0);
        return;
    }

    var start = (tablePage - 1) * tablePageSize;
    var slice = filteredStudents.slice(start, start + tablePageSize);

    tbody.innerHTML = slice.map(function(s, i) {
        var disabled = isStudentDisabled(s);
        var statusCls = disabled ? 'disabled' : 'active';
        var statusText = disabled ? '已禁用' : '正常';
        var toggleLabel = disabled ? '恢复' : '禁用';
        var toggleCls = disabled ? 'primary' : 'warn';
        return '<tr data-id="' + escapeHtml(String(s.id)) + '">' +
            '<td class="col-num">' + (start + i + 1) + '</td>' +
            '<td class="col-user"><strong>' + escapeHtml(s.username) + '</strong></td>' +
            '<td class="col-email text-muted">' + escapeHtml(s.email || '—') + '</td>' +
            '<td class="col-status"><span class="status-badge ' + statusCls + '">' + statusText + '</span></td>' +
            '<td class="col-time text-muted">' + formatCreatedAt(s.createdAt) + '</td>' +
            '<td class="col-actions"><div class="row-actions">' +
            '<button type="button" class="btn-row primary btn-reset-pwd" data-id="' + escapeHtml(String(s.id)) + '" data-name="' + escapeHtml(s.username) + '">重置密码</button>' +
            '<button type="button" class="btn-row ' + toggleCls + ' btn-toggle-status" data-id="' + escapeHtml(String(s.id)) + '" data-name="' + escapeHtml(s.username) + '" data-will-disable="' + (disabled ? '0' : '1') + '">' + toggleLabel + '</button>' +
            '<button type="button" class="btn-row danger btn-delete-student" data-id="' + escapeHtml(String(s.id)) + '" data-name="' + escapeHtml(s.username) + '">删除</button>' +
            '</div></td></tr>';
    }).join('');

    tbody.querySelectorAll('.btn-reset-pwd').forEach(function(btn) {
        btn.addEventListener('click', function() {
            openResetModal(btn.dataset.id, btn.dataset.name);
        });
    });
    tbody.querySelectorAll('.btn-toggle-status').forEach(function(btn) {
        btn.addEventListener('click', function() {
            openToggleModal(btn.dataset.id, btn.dataset.name, btn.dataset.willDisable === '1');
        });
    });
    tbody.querySelectorAll('.btn-delete-student').forEach(function(btn) {
        btn.addEventListener('click', function() {
            openDeleteModal(btn.dataset.id, btn.dataset.name);
        });
    });

    renderPagination(total, pages);
}

async function loadStudents() {
    var data = await apiFetch('/admin/students');
    allStudents = data.students || [];
    renderTable();
}

function openResetModal(id, username) {
    resetTargetId = id;
    document.getElementById('resetPwdUsername').textContent = username || id;
    document.getElementById('resetPwdInput').value = '';
    document.getElementById('resetPwdConfirm').value = '';
    document.getElementById('resetPwdModal').classList.remove('hidden');
}

function closeResetModal() {
    resetTargetId = null;
    document.getElementById('resetPwdModal').classList.add('hidden');
}

async function confirmResetPassword() {
    if (!resetTargetId) return;
    var pwd = document.getElementById('resetPwdInput').value;
    var confirm = document.getElementById('resetPwdConfirm').value;
    if (pwd.length < 6 || pwd.length > 32) {
        showToast('密码长度须为 6–32 位', 'error');
        return;
    }
    if (pwd !== confirm) {
        showToast('两次输入的密码不一致', 'error');
        return;
    }
    try {
        await apiFetch('/admin/students/' + resetTargetId + '/reset-password', {
            method: 'POST',
            body: JSON.stringify({ password: pwd })
        });
        showToast('密码已重置', 'success');
        closeResetModal();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openToggleModal(id, username, willDisable) {
    pendingToggle = { id: id, disabled: willDisable };
    document.getElementById('toggleStatusTitle').textContent = willDisable ? '禁用账号' : '恢复账号';
    document.getElementById('toggleStatusMessage').textContent = willDisable
        ? '确定要禁用学生「' + username + '」吗？禁用后将无法登录。'
        : '确定要恢复学生「' + username + '」的账号吗？';
    document.getElementById('confirmToggleStatusBtn').textContent = willDisable ? '确认禁用' : '确认恢复';
    document.getElementById('toggleStatusModal').classList.remove('hidden');
}

function closeToggleModal() {
    pendingToggle = null;
    document.getElementById('toggleStatusModal').classList.add('hidden');
}

async function confirmToggleStatus() {
    if (!pendingToggle) return;
    try {
        await apiFetch('/admin/students/' + pendingToggle.id, {
            method: 'PATCH',
            body: JSON.stringify({ disabled: pendingToggle.disabled })
        });
        showToast(pendingToggle.disabled ? '已禁用' : '已恢复', 'success');
        closeToggleModal();
        await loadStudents();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openDeleteModal(id, username) {
    pendingDelete = { id: id };
    document.getElementById('deleteStudentMessage').textContent =
        '确定要删除学生「' + (username || id) + '」吗？将同时删除其学习记录、对话与语音数据，且不可恢复。';
    document.getElementById('deleteStudentModal').classList.remove('hidden');
}

function closeDeleteModal() {
    pendingDelete = null;
    document.getElementById('deleteStudentModal').classList.add('hidden');
}

async function confirmDeleteStudent() {
    if (!pendingDelete) return;
    try {
        await apiFetch('/admin/students/' + pendingDelete.id, { method: 'DELETE' });
        showToast('学生已删除', 'success');
        closeDeleteModal();
        await loadStudents();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function bindModalOverlay(overlayId, closeFn) {
    var el = document.getElementById(overlayId);
    if (!el) return;
    el.addEventListener('click', function(e) {
        if (e.target === el) closeFn();
    });
}

async function initPage() {
    var user = getUser();
    if (!user) {
        window.location.href = 'login.html';
        return;
    }
    if (user.role !== 'teacher') {
        window.location.href = 'index.html';
        return;
    }
    document.getElementById('userName').textContent = user.username;

    document.getElementById('refreshBtn').addEventListener('click', function() {
        loadStudents().catch(function(e) { showToast(e.message, 'error'); });
    });

    var searchTimer;
    document.getElementById('studentSearch').addEventListener('input', function() {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function() {
            tablePage = 1;
            renderTable();
        }, 200);
    });

    var pageSizeSelect = document.getElementById('studentsPageSizeSelect');
    if (pageSizeSelect) {
        pageSizeSelect.value = String(tablePageSize);
        pageSizeSelect.addEventListener('change', function() {
            tablePageSize = parseInt(pageSizeSelect.value, 10) || 15;
            tablePage = 1;
            renderTable();
        });
    }

    document.getElementById('prevPageBtn').addEventListener('click', function() {
        goStudentsPage(tablePage - 1);
    });
    document.getElementById('nextPageBtn').addEventListener('click', function() {
        goStudentsPage(tablePage + 1);
    });

    function jumpStudentsPageFromInput() {
        var input = document.getElementById('studentsPageJumpInput');
        if (!input) return;
        var pages = getPageCount(filteredStudents.length);
        var n = parseInt(input.value, 10);
        if (!n || n < 1) {
            showToast('请输入有效页码', 'error');
            return;
        }
        if (n > pages) {
            showToast('页码不能超过 ' + pages, 'error');
            return;
        }
        goStudentsPage(n);
    }
    var studentsPageJumpBtn = document.getElementById('studentsPageJumpBtn');
    if (studentsPageJumpBtn) {
        studentsPageJumpBtn.addEventListener('click', jumpStudentsPageFromInput);
    }
    var studentsPageJumpInput = document.getElementById('studentsPageJumpInput');
    if (studentsPageJumpInput) {
        studentsPageJumpInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                jumpStudentsPageFromInput();
            }
        });
    }

    document.getElementById('closeResetPwdBtn').addEventListener('click', closeResetModal);
    document.getElementById('cancelResetPwdBtn').addEventListener('click', closeResetModal);
    document.getElementById('confirmResetPwdBtn').addEventListener('click', function() {
        confirmResetPassword().catch(function(e) { showToast(e.message, 'error'); });
    });
    bindModalOverlay('resetPwdModal', closeResetModal);

    document.getElementById('closeToggleStatusBtn').addEventListener('click', closeToggleModal);
    document.getElementById('cancelToggleStatusBtn').addEventListener('click', closeToggleModal);
    document.getElementById('confirmToggleStatusBtn').addEventListener('click', function() {
        confirmToggleStatus().catch(function(e) { showToast(e.message, 'error'); });
    });
    bindModalOverlay('toggleStatusModal', closeToggleModal);

    document.getElementById('closeDeleteStudentBtn').addEventListener('click', closeDeleteModal);
    document.getElementById('cancelDeleteStudentBtn').addEventListener('click', closeDeleteModal);
    document.getElementById('confirmDeleteStudentBtn').addEventListener('click', function() {
        confirmDeleteStudent().catch(function(e) { showToast(e.message, 'error'); });
    });
    bindModalOverlay('deleteStudentModal', closeDeleteModal);

    if (typeof initProfileSettings === 'function') {
        initProfileSettings({
            hideWhenOpen: ['.students-body'],
            pageTitleEl: '#pageTitle',
            pageTitleOpen: '⚙️ 个人设置',
            restoreTitle: '👥 学生账号管理'
        });
    }

    try {
        await loadStudents();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

document.addEventListener('DOMContentLoaded', initPage);
