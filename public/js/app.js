/* ================================================================
   Cookie 工具函数
   ================================================================ */

/* 设置 Cookie */
function setCookie(name, value, days) {
    var date = new Date();
    date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
    var expires = "expires=" + date.toUTCString();
    document.cookie = name + "=" + encodeURIComponent(JSON.stringify(value)) + ";" + expires + ";path=/";
}

/* 读取 Cookie */
function getCookie(name) {
    var value = "; " + document.cookie;
    var parts = value.split("; " + name + "=");
    if (parts.length === 2) {
        try {
            return JSON.parse(decodeURIComponent(parts.pop().split(";").shift()));
        } catch (e) {
            return null;
        }
    }
    return null;
}

/* 删除 Cookie */
function deleteCookie(name) {
    document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;";
}

/* 获取当前用户 */
function getUser() {
    return getCookie('user');
}

/* 获取用户令牌 */
function getToken() {
    var user = getUser();
    return user ? user.token : null;
}

/* ================================================================
   通用工具函数
   ================================================================ */

/* HTML 转义，防止 XSS */
function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m];
    });
}

/* Toast 消息提示 */
function showToast(message, type) {
    type = type || 'info';
    var container = document.getElementById('toastContainer');
    var toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function() { toast.classList.add('show'); }, 10);
    setTimeout(function() {
        toast.classList.remove('show');
        setTimeout(function() { toast.remove(); }, 300);
    }, 3000);
}

/* 日期格式化 */
function formatDate(isoStr) {
    try {
        var d = new Date(isoStr);
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0') + ' ' +
            String(d.getHours()).padStart(2, '0') + ':' +
            String(d.getMinutes()).padStart(2, '0');
    } catch (e) { return isoStr; }
}

/* Modal 显示/隐藏（display 方式，兼容其他页面） */
function openModal(id) { document.getElementById(id).style.display = 'flex'; }
function closeModal(id) { document.getElementById(id).style.display = 'none'; }

/* ================================================================
   API 通信层
   ================================================================ */

var API_BASE = '/api';

/* 登录状态检查 */
async function checkLogin() {
    var user = getUser();
    if (!user) {
        window.location.href = 'login.html';
        return null;
    }
    return user;
}

/* 通用 API 请求封装 */
async function apiFetch(url, options) {
    options = options || {};
    var token = getToken();
    var headers = { 'Content-Type': 'application/json' };
    if (token) {
        headers['Authorization'] = token;
    }
    var response = await fetch(API_BASE + url, {
        headers: headers,
        ...options
    });
    if (response.status === 401) {
        deleteCookie('user');
        window.location.href = 'login.html';
        throw new Error('未登录');
    }
    if (response.status === 204) {
        return null;
    }
    if (!response.ok) {
        var data = await response.json().catch(function() { return {}; });
        throw new Error(data.error || data.message || 'HTTP ' + response.status);
    }
    return await response.json();
}

/* ================================================================
   数据全局变量
   ================================================================ */

var agents = [];
var knowledgeBases = [];
var currentEditAgentId = null;
var currentDeleteAgentId = null;
var currentDeleteKbId = null;
var currentEditKbId = null;

/* ================================================================
   智能体数据加载与渲染
   ================================================================ */

/* 加载智能体列表 */
async function loadAgents() {
    agents = await apiFetch('/agents');
    renderAgentList();
}

/* 渲染智能体卡片列表 */
function renderAgentList() {
    var container = document.getElementById('agentsContainer');
    if (!agents.length) {
        container.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:60px;">暂无智能体</div>';
        return;
    }
    container.innerHTML = agents.map(function(agent) {
        var kbHtml = '';
        if (agent.knowledgeIds && agent.knowledgeIds.length > 0) {
            var kbNames = agent.knowledgeIds.map(function(kid) {
                var kb = knowledgeBases.find(function(k) { return k.id === kid; });
                return kb ? kb.name : null;
            }).filter(Boolean);
            if (kbNames.length) {
                kbHtml = '<div style="margin-top:6px;">' + kbNames.map(function(n) {
                    return '<span style="display:inline-block;font-size:0.75em;background:#edf2f7;color:#4a5568;padding:2px 8px;border-radius:4px;margin:2px 2px;">📚 ' + escapeHtml(n) + '</span>';
                }).join('') + '</div>';
            }
        }
        return '<div class="agent-card" data-id="' + agent.id + '">' +
            '<div class="card-header">' +
            '<span class="agent-name">' + agent.name +
            '<span class="agent-badge">' + agent.sceneCat + '</span></span>' +
            '</div>' +
            '<div class="agent-role">' +
            (agent.systemPrompt ? agent.systemPrompt.substring(0, 60) + (agent.systemPrompt.length > 60 ? '…' : '') : '') +
            '</div>' +
            '<div><span class="model-chip">' + agent.baseModel + '</span></div>' +
            kbHtml +
            '<div class="card-actions">' +
            '<button class="icon-btn btn-test test-agent" data-id="' + agent.id + '">💬 体验对话</button>' +
            '<button class="icon-btn btn-edit edit-agent" data-id="' + agent.id + '">✏️ 编辑配置</button>' +
            '<button class="icon-btn btn-delete delete-agent" data-id="' + agent.id + '">🗑 删除</button>' +
            '</div>' +
            '</div>';
    }).join('');

    container.querySelectorAll('.test-agent').forEach(function(btn) {
        btn.addEventListener('click', function() {
            window.location.href = 'chat.html?agentId=' + btn.dataset.id;
        });
    });
    container.querySelectorAll('.edit-agent').forEach(function(btn) {
        btn.addEventListener('click', function() {
            openEditModal(btn.dataset.id);
        });
    });
    container.querySelectorAll('.delete-agent').forEach(function(btn) {
        btn.addEventListener('click', function() {
            openConfirmDeleteModal(btn.dataset.id);
        });
    });
}

/* 渲染智能体表单中的知识库多选列表 */
function renderAgentKbList(selectedIds) {
    var container = document.getElementById('agentKbList');
    if (!container) return;
    if (!knowledgeBases.length) {
        container.innerHTML = '<div style="color:#a0aec0;font-size:0.9em;padding:12px;text-align:center;">暂无知识库，请先在知识库工坊中创建</div>';
        return;
    }
    selectedIds = selectedIds || [];
    container.innerHTML = '<div style="display:flex;flex-direction:column;gap:4px;">' +
        knowledgeBases.map(function(kb) {
            var checked = selectedIds.indexOf(kb.id) !== -1 ? 'checked' : '';
            var shortName = kb.name.length > 25 ? kb.name.substring(0, 25) + '...' : kb.name;
            var badge = kb.fileType ?
                '<span style="font-size:0.65em;color:#64748b;padding:1px 6px;border-radius:4px;background:#e2e8f0;margin-left:auto;">' + kb.fileType + '</span>' : '';
            return '<label style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:#f1f5f9;border-radius:8px;cursor:pointer;transition:background 0.2s;" title="' + escapeHtml(kb.name) + '">' +
                '<input type="checkbox" class="agent-kb-check" value="' + kb.id + '" ' + checked + ' style="width:16px;height:16px;">' +
                '<span style="font-size:0.85em;color:#374151;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">📄 ' + escapeHtml(shortName) + '</span>' +
                badge +
                '</label>';
        }).join('') + '</div>';
}

/* ================================================================
   智能体 CRUD 操作
   ================================================================ */

/* 打开创建智能体模态框 */
function openCreateModal() {
    document.getElementById('modalTitle').textContent = '创建教育智能体';
    document.getElementById('agentNameInput').value = '';
    document.getElementById('agentPromptInput').value = '';
    document.getElementById('agentModelSelect').value = 'DeepSeek-V2';
    document.getElementById('agentCatInput').value = '';
    document.getElementById('agentWorkflowSelect').value = '标准问答流';
    document.getElementById('agentWelcomeInput').value = '';
    document.getElementById('agentCoopCheck').checked = false;
    document.getElementById('coopModelSpan').style.display = 'none';
    document.getElementById('agentCoopModelSelect').value = '智谱GLM-4';
    renderAgentKbList([]);
    currentEditAgentId = null;
    document.getElementById('agentModal').classList.remove('hidden');
}

/* 打开编辑智能体模态框 */
function openEditModal(id) {
    var agent = agents.find(function(a) { return a.id === id; });
    if (!agent) return;
    document.getElementById('modalTitle').textContent = '编辑教育智能体';
    document.getElementById('agentNameInput').value = agent.name || '';
    document.getElementById('agentPromptInput').value = agent.systemPrompt || '';
    document.getElementById('agentModelSelect').value = agent.baseModel || 'DeepSeek-V2';
    document.getElementById('agentCatInput').value = agent.sceneCat || '';
    document.getElementById('agentWorkflowSelect').value = agent.workflow || '标准问答流';
    document.getElementById('agentWelcomeInput').value = agent.welcomeMsg || '';
    document.getElementById('agentCoopCheck').checked = agent.enableCoop || false;
    document.getElementById('coopModelSpan').style.display = agent.enableCoop ? 'flex' : 'none';

    var coopModel = agent.coopModel || '';
    var coopSelect = document.getElementById('agentCoopModelSelect');
    var coopOptions = Array.from(coopSelect.options).map(function(o) { return o.value; });
    if (coopOptions.indexOf(coopModel) !== -1) {
        coopSelect.value = coopModel;
    } else {
        coopSelect.value = '';
    }

    currentEditAgentId = id;
    renderAgentKbList(agent.knowledgeIds || []);
    document.getElementById('agentModal').classList.remove('hidden');
}

/* 关闭智能体模态框 */
function closeAgentModal() {
    document.getElementById('agentModal').classList.add('hidden');
}

/* 保存智能体（创建或编辑） */
async function saveAgent() {
    var name = document.getElementById('agentNameInput').value.trim();
    var prompt = document.getElementById('agentPromptInput').value.trim();
    var model = document.getElementById('agentModelSelect').value;
    var cat = document.getElementById('agentCatInput').value.trim() || '学科导师/学伴';
    var workflow = document.getElementById('agentWorkflowSelect').value;
    var welcome = document.getElementById('agentWelcomeInput').value.trim();
    var enableCoop = document.getElementById('agentCoopCheck').checked;
    var coopModel = enableCoop ? document.getElementById('agentCoopModelSelect').value : '';
    var kbChecks = document.querySelectorAll('.agent-kb-check:checked');
    var knowledgeIds = Array.from(kbChecks).map(function(cb) { return cb.value; });

    if (!name || !prompt) {
        showToast('请填写智能体名称和系统提示词', 'error');
        return;
    }

    var newAgent = {
        name: name,
        systemPrompt: prompt,
        baseModel: model,
        sceneCat: cat,
        workflow: workflow,
        welcomeMsg: welcome,
        enableCoop: enableCoop,
        coopModel: coopModel,
        knowledgeIds: knowledgeIds
    };

    try {
        if (currentEditAgentId) {
            newAgent.id = currentEditAgentId;
            await apiFetch('/agents/' + currentEditAgentId, {
                method: 'PUT',
                body: JSON.stringify(newAgent)
            });
            showToast('智能体编辑成功', 'success');
        } else {
            await apiFetch('/agents', {
                method: 'POST',
                body: JSON.stringify(newAgent)
            });
            showToast('智能体创建成功', 'success');
        }
        closeAgentModal();
        await loadAgents();
    } catch (err) {
        showToast(currentEditAgentId ? '编辑失败：' + err.message : '创建失败：' + err.message, 'error');
    }
}

/* 打开删除确认模态框 */
function openConfirmDeleteModal(id) {
    currentDeleteAgentId = id;
    document.getElementById('confirmDeleteModal').classList.remove('hidden');
}

/* 关闭删除确认模态框 */
function closeConfirmDeleteModal() {
    document.getElementById('confirmDeleteModal').classList.add('hidden');
}

/* 执行删除智能体 */
async function deleteAgent() {
    if (!currentDeleteAgentId) return;
    try {
        await apiFetch('/agents/' + currentDeleteAgentId, { method: 'DELETE' });
        showToast('智能体删除成功', 'success');
        closeConfirmDeleteModal();
        await loadAgents();
    } catch (err) {
        showToast('删除失败：' + err.message, 'error');
        closeConfirmDeleteModal();
    }
}

/* ================================================================
   用户信息加载
   ================================================================ */

/* 加载并显示当前登录用户信息 */
function loadUserInfo() {
    var user = getUser();
    if (user) {
        document.getElementById('userName').textContent = user.username;
        var roleSpan = document.getElementById('userRole');
        roleSpan.textContent = user.role === 'teacher' ? '教师' : '学生';
        roleSpan.className = 'role-badge' + (user.role === 'student' ? ' student' : '');

        if (user.role === 'student') {
            document.getElementById('createAgentBtn').style.display = 'none';
        } else {
            document.getElementById('createAgentBtn').style.display = 'inline-block';
        }
    }
}

/* ================================================================
   知识库数据加载与渲染
   ================================================================ */

/* 加载知识库列表 */
async function loadKnowledge() {
    try {
        knowledgeBases = await apiFetch('/knowledge');
        renderKnowledgeList();
        renderAgentList();
    } catch (err) {
        console.error('加载知识库失败:', err);
    }
}

/* 渲染知识库列表（支持搜索过滤） */
function renderKnowledgeList(filter) {
    var grid = document.getElementById('kbGrid');
    var stats = document.getElementById('kbStats');
    if (!grid) return;

    var list = knowledgeBases;
    if (filter) {
        var kw = filter.toLowerCase();
        list = list.filter(function(kb) {
            return kb.name.toLowerCase().indexOf(kw) !== -1 ||
                (kb.contentPreview && kb.contentPreview.toLowerCase().indexOf(kw) !== -1);
        });
    }

    stats.textContent = '共 ' + knowledgeBases.length + ' 个知识库' +
        (filter ? '，匹配 ' + list.length + ' 个' : '');

    if (!list.length) {
        grid.innerHTML = '<div class="kb-empty">' +
            (filter ? '🔍 未找到匹配的知识库' : '📚 暂无知识库，点击上方按钮上传或创建') +
            '</div>';
        return;
    }

    var user = getUser();
    var isTeacher = user && user.role === 'teacher';

    grid.innerHTML = list.map(function(kb) {
        var linkedHtml = '';
        if (kb.linkedAgents && kb.linkedAgents.length > 0) {
            linkedHtml = '<div class="kb-linked-agents"><div class="kb-linked-label">关联智能体：</div>' +
                kb.linkedAgents.map(function(a) {
                    return '<span class="kb-agent-tag">🤖 ' + escapeHtml(a.name) + '</span>';
                }).join('') +
                '</div>';
        }
        var actionsHtml = '';
        if (isTeacher) {
            actionsHtml = '<div class="kb-card-actions">' +
                '<button class="kb-action-btn view-kb" data-id="' + kb.id + '" title="查看">👁️</button>' +
                '<button class="kb-action-btn edit-kb" data-id="' + kb.id + '" title="编辑">✏️</button>' +
                '<button class="kb-action-btn danger delete-kb" data-id="' + kb.id + '" title="删除">🗑️</button>' +
                '</div>';
        } else {
            actionsHtml = '<div class="kb-card-actions">' +
                '<button class="kb-action-btn view-kb" data-id="' + kb.id + '" title="查看">👁️</button>' +
                '</div>';
        }
        var charCount = kb.charCount || (kb.fullContent ? kb.fullContent.length : 0);
        var fileType = kb.fileType || 'TXT';
        var createdAt = kb.createdAt ? formatDate(kb.createdAt) : '未知';
        var createdBy = kb.createdBy || '未知';

        return '<div class="kb-card">' +
            '<div class="kb-card-header">' +
            '<div class="kb-card-title">📄 ' + escapeHtml(kb.name) +
            ' <span class="kb-file-badge">' + fileType + '</span></div>' +
            actionsHtml +
            '</div>' +
            '<div class="kb-card-preview">' +
            escapeHtml((kb.contentPreview || '').substring(0, 100)) +
            '</div>' +
            '<div class="kb-card-meta">' +
            '<span class="kb-meta-item">📝 ' + charCount + ' 字</span>' +
            '<span class="kb-meta-item">📅 ' + createdAt + '</span>' +
            '<span class="kb-meta-item">👤 ' + escapeHtml(createdBy) + '</span>' +
            '</div>' +
            linkedHtml +
            '</div>';
    }).join('');

    grid.querySelectorAll('.view-kb').forEach(function(btn) {
        btn.addEventListener('click', function() { viewKnowledge(btn.dataset.id); });
    });
    if (isTeacher) {
        grid.querySelectorAll('.edit-kb').forEach(function(btn) {
            btn.addEventListener('click', function() { openEditKbModal(btn.dataset.id); });
        });
        grid.querySelectorAll('.delete-kb').forEach(function(btn) {
            btn.addEventListener('click', function() { openDeleteKbModal(btn.dataset.id); });
        });
    }
}

/* ================================================================
   知识库 CRUD 操作
   ================================================================ */

/* 查看知识库详情 */
function viewKnowledge(id) {
    var kb = knowledgeBases.find(function(k) { return k.id === id; });
    if (!kb) return;
    document.getElementById('kbViewTitle').textContent = '📄 ' + kb.name;
    var charCount = kb.charCount || (kb.fullContent ? kb.fullContent.length : 0);
    var fileType = kb.fileType || 'TXT';
    var createdAt = kb.createdAt ? formatDate(kb.createdAt) : '未知';
    var updatedAt = kb.updatedAt ? formatDate(kb.updatedAt) : '';
    var metaHtml = '<div class="kb-card-meta" style="margin-bottom:8px;">' +
        '<span class="kb-meta-item">📄 ' + fileType + '</span>' +
        '<span class="kb-meta-item">📝 ' + charCount + ' 字</span>' +
        '<span class="kb-meta-item">📅 创建: ' + createdAt + '</span>' +
        (updatedAt ? '<span class="kb-meta-item">✏️ 更新: ' + updatedAt + '</span>' : '') +
        '</div>';
    if (kb.linkedAgents && kb.linkedAgents.length > 0) {
        metaHtml += '<div style="margin-top:6px;"><span style="font-size:0.8rem;color:#94a3b8;">关联智能体：</span>' +
            kb.linkedAgents.map(function(a) {
                return '<span class="kb-agent-tag">🤖 ' + escapeHtml(a.name) + '</span>';
            }).join('') +
            '</div>';
    }
    document.getElementById('kbViewMeta').innerHTML = metaHtml;
    document.getElementById('kbViewContent').textContent = kb.fullContent || kb.contentPreview || '（无内容）';
    document.getElementById('kbViewModal').classList.remove('hidden');
}

/* 打开知识库编辑模态框 */
function openEditKbModal(id) {
    var kb = knowledgeBases.find(function(k) { return k.id === id; });
    if (!kb) return;
    currentEditKbId = id;
    document.getElementById('kbEditTitle').textContent = '✏️ 编辑 - ' + kb.name;
    document.getElementById('kbEditName').value = kb.name || '';
    document.getElementById('kbEditContent').value = kb.fullContent || '';
    document.getElementById('kbEditModal').classList.remove('hidden');
}

/* 保存知识库编辑 */
async function saveKbEdit() {
    if (!currentEditKbId) return;
    var name = document.getElementById('kbEditName').value.trim();
    var content = document.getElementById('kbEditContent').value;
    if (!name) { showToast('请输入知识库名称', 'error'); return; }
    if (!content) { showToast('请输入知识库内容', 'error'); return; }
    try {
        await apiFetch('/knowledge/' + currentEditKbId, {
            method: 'PUT',
            body: JSON.stringify({ name: name, content: content })
        });
        showToast('知识库更新成功', 'success');
        document.getElementById('kbEditModal').classList.add('hidden');
        await loadKnowledge();
    } catch (err) {
        showToast('更新失败：' + err.message, 'error');
    }
}

/* 打开知识库删除确认模态框 */
function openDeleteKbModal(id) {
    var kb = knowledgeBases.find(function(k) { return k.id === id; });
    if (!kb) return;
    currentDeleteKbId = id;
    var linkedCount = (kb.linkedAgents || []).length;
    var msg = '确定要删除知识库「' + kb.name + '」吗？此操作不可撤销。';
    if (linkedCount > 0) {
        msg += '<br><br><span style="color:#dc2626;">⚠️ 该知识库被 ' + linkedCount +
            ' 个智能体关联，删除后将自动解除关联。</span>';
    }
    document.getElementById('kbDeleteMsg').innerHTML = msg;
    document.getElementById('kbDeleteModal').classList.remove('hidden');
}

/* 确认删除知识库 */
async function confirmDeleteKb() {
    if (!currentDeleteKbId) return;
    try {
        await apiFetch('/knowledge/' + currentDeleteKbId, { method: 'DELETE' });
        showToast('知识库删除成功', 'success');
        document.getElementById('kbDeleteModal').classList.add('hidden');
        currentDeleteKbId = null;
        await loadKnowledge();
    } catch (err) {
        showToast('删除失败：' + err.message, 'error');
    }
}

/* 手动创建知识库 */
async function createKbManual() {
    var name = document.getElementById('kbCreateName').value.trim();
    var content = document.getElementById('kbCreateContent').value;
    if (!name) { showToast('请输入知识库名称', 'error'); return; }
    if (!content) { showToast('请输入知识库内容', 'error'); return; }
    try {
        await apiFetch('/knowledge/create', {
            method: 'POST',
            body: JSON.stringify({ name: name, content: content })
        });
        showToast('知识库创建成功', 'success');
        document.getElementById('kbCreateModal').classList.add('hidden');
        document.getElementById('kbCreateName').value = '';
        document.getElementById('kbCreateContent').value = '';
        await loadKnowledge();
    } catch (err) {
        showToast('创建失败：' + err.message, 'error');
    }
}

/* 上传知识库文件 */
async function uploadKbFile(file) {
    var formData = new FormData();
    formData.append('filename', encodeURIComponent(file.name));
    formData.append('file', file);
    var token = getToken();
    var headers = {};
    if (token) headers['Authorization'] = token;
    var res = await fetch(API_BASE + '/knowledge/upload', {
        method: 'POST',
        headers: headers,
        body: formData
    });
    if (!res.ok) {
        var data = await res.json().catch(function() { return {}; });
        throw new Error(data.error || '上传失败');
    }
    return await res.json();
}

/* ================================================================
   知识库通用 API 封装（供其他页面调用）
   ================================================================ */

/* 通用知识库创建 */
async function createKnowledge(name, content) {
    return await apiFetch('/knowledge/create', {
        method: 'POST',
        body: JSON.stringify({ name: name, content: content })
    });
}

/* 通用知识库更新 */
async function updateKnowledge(id, name, content) {
    return await apiFetch('/knowledge/' + id, {
        method: 'PUT',
        body: JSON.stringify({ name: name, content: content })
    });
}

/* 通用知识库删除 */
async function deleteKnowledge(id) {
    await apiFetch('/knowledge/' + id, { method: 'DELETE' });
    await loadKnowledge();
}

/* ================================================================
   聊天功能（聊天页面使用）
   ================================================================ */

/* 发送聊天消息 */
async function sendChat(agentId, message) {
    var token = getToken();
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = token;
    var res = await fetch(API_BASE + '/chat', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
            agentId: agentId,
            messages: [{ role: 'user', content: message }]
        })
    });
    if (res.status === 401) {
        deleteCookie('user');
        window.location.href = 'login.html';
        throw new Error('登录已过期');
    }
    var data = await res.json();
    return data.reply;
}

/* ================================================================
   页面初始化与事件绑定
   ================================================================ */

/* 初始化主页面 */
async function initPage() {
    await checkLogin();
    loadUserInfo();
    await loadAgents();
    await loadKnowledge();

    /* 退出登录 */
    document.getElementById('logoutBtn').addEventListener('click', function() {
        deleteCookie('user');
        window.location.href = 'login.html';
    });

    /* 智能体模态框事件 */
    document.getElementById('createAgentBtn').addEventListener('click', openCreateModal);
    document.getElementById('closeModalBtn').addEventListener('click', closeAgentModal);
    document.getElementById('cancelModalBtn').addEventListener('click', closeAgentModal);
    document.getElementById('saveAgentBtn').addEventListener('click', saveAgent);

    /* 多模型协同开关 */
    document.getElementById('agentCoopCheck').addEventListener('change', function() {
        document.getElementById('coopModelSpan').style.display = this.checked ? 'flex' : 'none';
    });

    /* 删除确认模态框事件 */
    document.getElementById('closeConfirmBtn').addEventListener('click', closeConfirmDeleteModal);
    document.getElementById('cancelDeleteBtn').addEventListener('click', closeConfirmDeleteModal);
    document.getElementById('confirmDeleteBtn').addEventListener('click', deleteAgent);

    /* 点击模态框背景关闭 */
    document.getElementById('agentModal').addEventListener('click', function(e) {
        if (e.target === document.getElementById('agentModal')) closeAgentModal();
    });
    document.getElementById('confirmDeleteModal').addEventListener('click', function(e) {
        if (e.target === document.getElementById('confirmDeleteModal')) closeConfirmDeleteModal();
    });

    /* 知识库工坊：关闭并切换导航到智能体 */
    function switchToAgentsNav() {
        document.querySelectorAll('.nav-item').forEach(function(n) { n.classList.remove('active'); });
        var agentsNav = document.querySelector('.nav-item[data-tab="agents"]');
        if (agentsNav) agentsNav.classList.add('active');
    }
    document.getElementById('closeKbModal').addEventListener('click', function() {
        document.getElementById('knowledgeModal').classList.add('hidden');
        switchToAgentsNav();
    });
    document.getElementById('closeKbBtn').addEventListener('click', function() {
        document.getElementById('knowledgeModal').classList.add('hidden');
        switchToAgentsNav();
    });

    /* 知识库搜索 */
    document.getElementById('kbSearchInput').addEventListener('input', function() {
        renderKnowledgeList(this.value.trim());
    });

    /* 知识库文件上传 */
    document.getElementById('uploadKbBtn').addEventListener('click', function() {
        document.getElementById('kbFileInput').click();
    });
    document.getElementById('kbFileInput').addEventListener('change', async function(e) {
        var file = e.target.files[0];
        if (!file) return;
        var ext = file.name.split('.').pop().toLowerCase();
        if (['txt', 'md', 'csv', 'pdf', 'docx', 'doc'].indexOf(ext) === -1) {
            showToast('仅支持 TXT、MD、CSV、PDF、DOCX 格式文件', 'error');
            this.value = '';
            return;
        }
        try {
            await uploadKbFile(file);
            showToast('知识库上传成功', 'success');
            await loadKnowledge();
        } catch (err) {
            showToast('上传失败：' + err.message, 'error');
        }
        this.value = '';
    });

    /* 知识库手动创建 */
    document.getElementById('createKbBtn').addEventListener('click', function() {
        document.getElementById('kbCreateName').value = '';
        document.getElementById('kbCreateContent').value = '';
        document.getElementById('kbCreateModal').classList.remove('hidden');
    });
    document.getElementById('closeKbCreateModal').addEventListener('click', function() {
        document.getElementById('kbCreateModal').classList.add('hidden');
    });
    document.getElementById('cancelKbCreateBtn').addEventListener('click', function() {
        document.getElementById('kbCreateModal').classList.add('hidden');
    });
    document.getElementById('saveKbCreateBtn').addEventListener('click', createKbManual);
    document.getElementById('kbCreateModal').addEventListener('click', function(e) {
        if (e.target === document.getElementById('kbCreateModal')) {
            document.getElementById('kbCreateModal').classList.add('hidden');
        }
    });

    /* 知识库查看 */
    document.getElementById('closeKbViewModal').addEventListener('click', function() {
        document.getElementById('kbViewModal').classList.add('hidden');
    });
    document.getElementById('closeKbViewBtn').addEventListener('click', function() {
        document.getElementById('kbViewModal').classList.add('hidden');
    });
    document.getElementById('kbViewModal').addEventListener('click', function(e) {
        if (e.target === document.getElementById('kbViewModal')) {
            document.getElementById('kbViewModal').classList.add('hidden');
        }
    });

    /* 知识库编辑 */
    document.getElementById('closeKbEditModal').addEventListener('click', function() {
        document.getElementById('kbEditModal').classList.add('hidden');
    });
    document.getElementById('cancelKbEditBtn').addEventListener('click', function() {
        document.getElementById('kbEditModal').classList.add('hidden');
    });
    document.getElementById('saveKbEditBtn').addEventListener('click', saveKbEdit);
    document.getElementById('kbEditModal').addEventListener('click', function(e) {
        if (e.target === document.getElementById('kbEditModal')) {
            document.getElementById('kbEditModal').classList.add('hidden');
        }
    });

    /* 知识库删除确认 */
    document.getElementById('closeKbDeleteModal').addEventListener('click', function() {
        document.getElementById('kbDeleteModal').classList.add('hidden');
    });
    document.getElementById('cancelKbDeleteBtn').addEventListener('click', function() {
        document.getElementById('kbDeleteModal').classList.add('hidden');
    });
    document.getElementById('confirmKbDeleteBtn').addEventListener('click', confirmDeleteKb);
    document.getElementById('kbDeleteModal').addEventListener('click', function(e) {
        if (e.target === document.getElementById('kbDeleteModal')) {
            document.getElementById('kbDeleteModal').classList.add('hidden');
        }
    });

    /* 学生角色隐藏上传/创建按钮 */
    var user = getUser();
    if (user && user.role === 'student') {
        document.getElementById('uploadKbBtn').style.display = 'none';
        document.getElementById('createKbBtn').style.display = 'none';
    }

    /* 侧边栏导航切换 */
    document.querySelectorAll('.nav-item').forEach(function(item) {
        item.addEventListener('click', function() {
            document.querySelectorAll('.nav-item').forEach(function(n) { n.classList.remove('active'); });
            item.classList.add('active');
            if (item.dataset.tab === 'knowledge') {
                loadKnowledge();
                document.getElementById('knowledgeModal').classList.remove('hidden');
            } else if (item.dataset.tab === 'agents') {
                loadAgents();
            }
        });
    });
}

/* DOM 加载完成后初始化 */
document.addEventListener('DOMContentLoaded', initPage);