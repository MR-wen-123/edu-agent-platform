/* 全局配置和状态变量 */
var API_BASE = '/api';
var agent = null;
var conversationHistory = [];
var autoVoice = false;
var recognition = null;
var isRecording = false;
var isEnglishAgent = false;
var isSending = false;
var allAgents = [];
var currentAgentId = null;
var agentIconMap = { "1": "📜", "2": "🎓", "3": "🗣️", "1778778615423": "✏️" };
var learningSessionStart = 0;
var learningSessionAgent = null;
var TEACHING_TOOL_SCENE = '教学辅助工具';
var displayLog = [];
var saveChatTimer = null;

function nowTimestamp() {
    return new Date().toISOString();
}

function formatMessageTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    var dayStart = function (dt) {
        return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
    };
    var diffDays = Math.round((dayStart(now) - dayStart(d)) / 86400000);
    if (diffDays === 0) return '今天 ' + hm;
    if (diffDays === 1) return '昨天 ' + hm;
    if (d.getFullYear() === now.getFullYear()) {
        return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm;
    }
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm;
}

function messageTimeHtml(ts) {
    if (!ts) return '';
    var label = formatMessageTime(ts);
    if (!label) return '';
    return '<time class="message-time" datetime="' + escapeHtml(ts) + '">' + escapeHtml(label) + '</time>';
}

function scheduleSaveChatSession() {
    if (!agent || !currentAgentId) return;
    if (saveChatTimer) clearTimeout(saveChatTimer);
    saveChatTimer = setTimeout(function () {
        saveChatTimer = null;
        persistChatSession();
    }, 400);
}

function persistChatSession() {
    if (!agent || !currentAgentId) return Promise.resolve();
    var token = getToken();
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = token;
    return fetch(API_BASE + '/chat/sessions/' + encodeURIComponent(agent.id), {
        method: 'PUT',
        headers: headers,
        body: JSON.stringify({
            messages: conversationHistory,
            display: displayLog
        })
    }).catch(function (err) {
        console.warn('保存对话失败:', err.message);
    });
}

async function fetchChatSession(agentId) {
    var token = getToken();
    var headers = {};
    if (token) headers.Authorization = token;
    var res = await fetch(API_BASE + '/chat/sessions/' + encodeURIComponent(agentId), { headers: headers });
    if (res.status === 401) {
        deleteCookie('user');
        window.location.href = 'login.html';
        return null;
    }
    if (!res.ok) return null;
    return res.json();
}

async function clearChatSessionOnServer(agentId) {
    var token = getToken();
    var headers = {};
    if (token) headers.Authorization = token;
    await fetch(API_BASE + '/chat/sessions/' + encodeURIComponent(agentId), {
        method: 'DELETE',
        headers: headers
    });
}

function speechFeedbackHtml(speechAnalysis, extraClass) {
    if (!speechAnalysis) return '';
    extraClass = extraClass || ' speech-feedback--user';
    var inner = '<div class="speech-feedback-title">发音反馈</div>';
    inner += '<span class="speech-score">评分 ' + speechAnalysis.score + ' 分</span>';
    if (speechAnalysis.corrections && speechAnalysis.corrections.length > 0) {
        inner += '<br><strong>纠正建议:</strong>';
        speechAnalysis.corrections.forEach(function (c) {
            inner += '<br><span class="speech-correction">"' + escapeHtml(c.original) + '"</span> → <span class="speech-suggestion">"' + escapeHtml(c.corrected) + '"</span>';
        });
    }
    if (speechAnalysis.suggestions && speechAnalysis.suggestions.length > 0) {
        inner += '<br><strong>改进建议:</strong> ' + escapeHtml(speechAnalysis.suggestions.join('；'));
    }
    if (window.AiGenerated && AiGenerated.speechFeedbackShell) {
        return AiGenerated.speechFeedbackShell(inner, extraClass);
    }
    return '<div class="speech-feedback' + extraClass + '">' + inner + '</div>';
}

function formatBotBubbleHtml(text) {
    if (window.ChatFormat && ChatFormat.formatBotMessageHtml) {
        return ChatFormat.formatBotMessageHtml(text);
    }
    return escapeHtml(text);
}

function buildBotMessageHtml(text, speechAnalysis, ts, isAiContent) {
    isAiContent = isAiContent !== false;
    var escaped = escapeHtml(text);
    var bubbleHtml = formatBotBubbleHtml(text);
    var content = '<div class="message-content">';
    if (isAiContent && window.AiGenerated) {
        content += AiGenerated.botBubbleHtml(bubbleHtml);
    } else {
        content += '<div class="message-bubble">' + bubbleHtml + '</div>';
    }
    content += messageTimeHtml(ts);
    content += '</div>';
    if (speechAnalysis) {
        content += speechFeedbackHtml(speechAnalysis, '');
    }
    if (isAiContent && window.AiGenerated) {
        content += AiGenerated.botActionsHtml(escaped);
    } else {
        content += '<button type="button" class="voice-msg-btn" data-text="' + escaped + '">朗读</button>';
    }
    return content;
}

function voiceRecordingPlayUrl(audioId) {
    if (!audioId) return '';
    return API_BASE + '/chat/voice/' + encodeURIComponent(audioId);
}

function renderBotMessageUI(text, speechAnalysis, ts) {
    var container = document.getElementById('chatMessages');
    var div = document.createElement('div');
    div.className = 'message bot-message';
    div.innerHTML = buildBotMessageHtml(text, speechAnalysis, ts, true);
    container.appendChild(div);
    if (window.ChatFormat) ChatFormat.applyToMessageElement(div);
    container.scrollTop = container.scrollHeight;
}

function renderUserMessageUI(text, isVoice, ts, audioId, speechAnalysis) {
    var container = document.getElementById('chatMessages');
    var div = document.createElement('div');
    div.className = 'message user-message';
    var html = '<div class="message-content message-content--user">';
    html += '<div class="message-bubble">' + escapeHtml(text) + '</div>';
    html += messageTimeHtml(ts);
    html += '</div>';
    if (isVoice && speechAnalysis) {
        html += speechFeedbackHtml(speechAnalysis);
    }
    if (isVoice) {
        var playUrl = audioId ? voiceRecordingPlayUrl(audioId) : (currentAudioUrl || '');
        html += '<div class="voice-message-meta">';
        html += '<div class="input-method-tag"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg> 语音消息</div>';
        if (playUrl) {
            html += '<button type="button" class="voice-msg-btn replay-btn" data-audio="' + escapeHtml(playUrl) + '" data-text="' + escapeHtml(text) + '">回听录音</button>';
        }
        html += '</div>';
    }
    div.innerHTML = html;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function renderUserImageUI(hostedUrl, noteText, ts) {
    var container = document.getElementById('chatMessages');
    var div = document.createElement('div');
    div.className = 'message user-message';
    var html = '<div class="message-content message-content--user message-content--image">';
    if (hostedUrl) {
        html += '<img class="question-image-preview" src="' + escapeHtml(hostedUrl) + '" alt="题目图片">';
    }
    html += '<div class="question-image-tag">📷 题目图片</div>';
    if (hostedUrl) {
        html += '<a class="question-image-hosted-link" href="' + escapeHtml(hostedUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(hostedUrl) + '</a>';
    }
    if (noteText) {
        html += '<div class="message-bubble">' + escapeHtml(noteText) + '</div>';
    }
    html += messageTimeHtml(ts);
    html += '</div>';
    div.innerHTML = html;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function renderDisplayItem(item) {
    if (!item) return;
    var ts = item.at || null;
    if (item.role === 'user' && item.type === 'image') {
        renderUserImageUI(item.hostedUrl || '', item.note || '', ts);
    } else if (item.role === 'user') {
        renderUserMessageUI(
            item.text || '',
            !!item.isVoice,
            ts,
            item.audioId || '',
            item.speechAnalysis || null
        );
    } else if (item.role === 'assistant') {
        renderBotMessageUI(item.text || '', item.speechAnalysis || null, ts);
    }
}

function restoreChatFromSession(session) {
    var container = document.getElementById('chatMessages');
    if (!container) return false;
    if (!session || !session.messages || !session.messages.length) return false;

    container.innerHTML = '';
    conversationHistory = session.messages.slice();
    displayLog = Array.isArray(session.display) && session.display.length
        ? session.display.slice()
        : [];

    if (displayLog.length) {
        displayLog.forEach(renderDisplayItem);
    } else {
        conversationHistory.forEach(function (m) {
            if (m.role === 'user') renderUserMessageUI(m.content, false);
            else if (m.role === 'assistant') renderBotMessageUI(m.content, null);
        });
    }
    initVoiceButtons();
    container.scrollTop = container.scrollHeight;
    return true;
}

function showAgentWelcome() {
    var container = document.getElementById('chatMessages');
    if (container) container.innerHTML = '';
    conversationHistory = [];
    displayLog = [];
    var welcome = (agent.welcomeMsg && agent.welcomeMsg.trim())
        ? agent.welcomeMsg
        : '您好！我是您的智能体助手，请问有什么可以帮助您？';
    addBotMessage(welcome, null, true);
}

async function clearCurrentChat() {
    if (!agent || !currentAgentId) return;
    if (!window.confirm('确定清空与当前智能体的对话记录吗？')) return;
    stopSpeechPlayback();
    await clearChatSessionOnServer(agent.id);
    var container = document.getElementById('chatMessages');
    if (container) container.innerHTML = '';
    conversationHistory = [];
    displayLog = [];
    showAgentWelcome();
    showToast('对话已清空', 'info');
}

function postLearningSession(payload) {
    var user = getUser();
    if (!user || user.role !== 'student') return;
    var token = getToken();
    fetch(API_BASE + '/analytics/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': token || '' },
        body: JSON.stringify(payload),
        keepalive: true
    }).catch(function() {});
}

function endLearningSession() {
    if (!learningSessionStart) return;
    var durationSec = Math.round((Date.now() - learningSessionStart) / 1000);
    postLearningSession({
        action: 'end',
        agentId: learningSessionAgent ? learningSessionAgent.id : '',
        agentName: learningSessionAgent ? learningSessionAgent.name : '',
        durationSec: durationSec
    });
    learningSessionStart = 0;
    learningSessionAgent = null;
}

function startLearningSession() {
    endLearningSession();
    if (!agent) return;
    var user = getUser();
    if (!user || user.role !== 'student') return;
    learningSessionStart = Date.now();
    learningSessionAgent = agent;
    postLearningSession({
        action: 'start',
        agentId: agent.id,
        agentName: agent.name,
        durationSec: 0
    });
}

/* 读取指定名称的 Cookie 值 */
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

/* 删除指定名称的 Cookie */
function deleteCookie(name) {
    document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;";
}

/* 获取当前登录用户信息 */
function getUser() {
    return getCookie('user');
}

/* 获取当前用户的认证令牌 */
function getToken() {
    var user = getUser();
    return user ? user.token : null;
}

/* 检查登录状态，未登录则跳转到登录页 */
async function checkLogin() {
    var user = getUser();
    if (!user) {
        window.location.href = 'login.html';
        return null;
    }
    return user;
}

/* 获取 URL 查询参数 */
function getQueryParam(param) {
    return new URLSearchParams(window.location.search).get(param);
}

function showToast(message, type) {
    type = type || 'info';
    var container = document.getElementById('toastContainer');
    if (!container) return;
    var toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function () { toast.classList.add('show'); }, 10);
    setTimeout(function () {
        toast.classList.remove('show');
        setTimeout(function () { toast.remove(); }, 300);
    }, 2800);
}

function isTeachingToolScene(agentItem) {
    if (!agentItem || !agentItem.sceneCat) return false;
    var cat = String(agentItem.sceneCat).trim();
    if (cat === TEACHING_TOOL_SCENE) return true;
    return /教学辅助/.test(cat);
}

var VOICE_INTERACTION_PATTERN = /语音|口语|录音|发音|听说|跟读|对练|英语口语|voice|speech|oral|speaking|pronunciation|dictation/i;

function agentCapabilityText(agentItem) {
    if (!agentItem) return '';
    return [agentItem.name, agentItem.sceneCat, agentItem.systemPrompt, agentItem.workflow, agentItem.welcomeMsg]
        .filter(Boolean)
        .join('\n');
}

function isVoiceInteractionAgent(agentItem) {
    return VOICE_INTERACTION_PATTERN.test(agentCapabilityText(agentItem));
}

function resetVoiceInputButtonUI() {
    var voiceBtn = document.getElementById('voiceInputBtn');
    if (!voiceBtn) return;
    var micSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
    voiceBtn.classList.remove('recording');
    voiceBtn.innerHTML = micSvg;
    var input = document.getElementById('messageInput');
    if (input) input.placeholder = '输入您的问题...';
}

function finalizeVoiceRecording() {
    return new Promise(function (resolve) {
        var done = function () {
            voiceCaptureFinalizing = false;
            resetVoiceInputButtonUI();
            resolve(pendingVoiceBlob || null);
        };
        if (!isRecording && !(mediaRecorder && mediaRecorder.state === 'recording')) {
            done();
            return;
        }
        voiceCaptureFinalizing = true;
        isRecording = false;
        if (recognition) {
            try { recognition.stop(); } catch (e) { /* ignore */ }
        }
        stopAudioRecording(done);
    });
}

function stopVoiceRecordingIfActive() {
    if (!isRecording && !(mediaRecorder && mediaRecorder.state === 'recording')) return Promise.resolve();
    return finalizeVoiceRecording();
}

function updateVoiceInputUI() {
    var showVoice = agent && isVoiceInteractionAgent(agent);
    var langSelect = document.getElementById('speechLang');
    var voiceBtn = document.getElementById('voiceInputBtn');

    if (!showVoice) {
        stopVoiceRecordingIfActive();
        if (langSelect) langSelect.classList.add('hidden');
        if (voiceBtn) voiceBtn.classList.add('hidden');
        isEnglishAgent = false;
        return;
    }

    if (langSelect) langSelect.classList.remove('hidden');
    if (voiceBtn) voiceBtn.classList.remove('hidden');

    isEnglishAgent = /英语|English/i.test(agentCapabilityText(agent)) || /口语/.test(agent.name || '');
    if (langSelect) {
        if (isEnglishAgent) {
            langSelect.value = 'en-US';
            langSelect.disabled = true;
        } else {
            langSelect.value = 'zh-CN';
            langSelect.disabled = false;
        }
    }
}

function updateQuestionUploadUI() {
    var wrap = document.getElementById('questionUploadWrap');
    if (!wrap) return;
    var user = getUser();
    var show = user && user.role === 'student' && agent && isTeachingToolScene(agent);
    wrap.classList.toggle('hidden', !show);
}

function addUserImageMessage(previewUrl, noteText, hostedUrl, ts) {
    renderUserImageUI(hostedUrl || previewUrl || '', noteText || '', ts || nowTimestamp());
}

function setQuestionUploadBusy(busy) {
    var uploadBtn = document.getElementById('questionUploadBtn');
    var linkBtn = document.getElementById('questionLinkBtn');
    var sendBtn = document.getElementById('sendBtn');
    if (uploadBtn) uploadBtn.disabled = busy;
    if (linkBtn) linkBtn.disabled = busy;
    if (sendBtn) sendBtn.disabled = busy;
}

async function sendQuestionImageUrl(imageUrl, previewUrl, noteText) {
    if (!imageUrl || !agent || isSending) return;
    isSending = true;
    stopSpeechPlayback();
    var imgTs = nowTimestamp();
    addUserImageMessage(previewUrl || imageUrl, noteText, imageUrl, imgTs);
    displayLog.push({ role: 'user', type: 'image', hostedUrl: imageUrl, note: noteText || '', at: imgTs });
    document.getElementById('messageInput').value = '';
    showTyping();
    setQuestionUploadBusy(true);

    var blobUrl = previewUrl && previewUrl.indexOf('blob:') === 0 ? previewUrl : null;

    try {
        var token = getToken();
        var response = await fetch(API_BASE + '/chat/question-image', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: token || ''
            },
            body: JSON.stringify({
                agentId: agent.id,
                message: noteText,
                messages: conversationHistory,
                imageUrl: imageUrl
            })
        });

        if (response.status === 401) {
            deleteCookie('user');
            window.location.href = 'login.html';
            return;
        }

        var data = await response.json().catch(function () { return {}; });
        if (!response.ok) {
            if (response.status === 404 && data.error === '接口不存在') {
                throw new Error('服务端未加载题目拍照接口，请在项目目录执行 npm run restart 或重启 node server.js');
            }
            throw new Error(data.error || '题目图片上传失败');
        }

        var historyContent = data.historyUserContent || ('[学生上传了题目图片]' + (noteText ? '\n' + noteText : ''));
        conversationHistory.push({ role: 'user', content: historyContent });
        hideTyping();
        addBotMessage(data.reply, null);

        if (data.usedVision === false && data.visionError) {
            showToast('已使用 OCR + glm-4-flash-250414 文字作答', 'info');
        } else if (data.usedVision && data.visionModel) {
            showToast('图床已就绪，' + data.visionModel + ' 已完成视觉理解', 'success');
        } else {
            showToast('题目已提交解答', 'success');
        }
    } catch (err) {
        hideTyping();
        addBotMessage('题目图片处理失败：' + err.message, null, false, false);
        showToast(err.message, 'error');
    } finally {
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        isSending = false;
        setQuestionUploadBusy(false);
        var fileInput = document.getElementById('questionImageInput');
        if (fileInput) fileInput.value = '';
    }
}

async function sendQuestionImage(file) {
    if (!file || !agent || isSending) return;
    isSending = true;
    stopSpeechPlayback();

    var noteText = document.getElementById('messageInput').value.trim();
    var previewUrl = URL.createObjectURL(file);
    document.getElementById('messageInput').value = '';
    showTyping();
    showToast('正在上传图床并解题…', 'info');
    setQuestionUploadBusy(true);

    try {
        var token = getToken();
        var formData = new FormData();
        formData.append('image', file);
        formData.append('agentId', agent.id);
        formData.append('message', noteText);
        formData.append('messages', JSON.stringify(conversationHistory));

        var response = await fetch(API_BASE + '/chat/question-image', {
            method: 'POST',
            headers: token ? { Authorization: token } : {},
            body: formData
        });

        if (response.status === 401) {
            deleteCookie('user');
            window.location.href = 'login.html';
            return;
        }

        var data = await response.json().catch(function () { return {}; });
        if (!response.ok) {
            if (response.status === 404 && data.error === '接口不存在') {
                throw new Error('服务端未加载题目拍照接口，请重启 node server.js');
            }
            throw new Error(data.error || '题目图片处理失败');
        }

        var hostedUrl = data.imageUrl || null;
        var imgTs = nowTimestamp();
        addUserImageMessage(hostedUrl || previewUrl, noteText, hostedUrl, imgTs);
        displayLog.push({ role: 'user', type: 'image', hostedUrl: hostedUrl || '', note: noteText || '', at: imgTs });

        var historyContent = data.historyUserContent || ('[学生上传了题目图片]' + (noteText ? '\n' + noteText : ''));
        conversationHistory.push({ role: 'user', content: historyContent });
        hideTyping();
        addBotMessage(data.reply, null);

        if (data.usedVision === false && data.visionError) {
            showToast('已使用 OCR + glm-4-flash-250414 文字作答', 'info');
        } else if (data.usedVision && data.visionModel) {
            var hostHint = data.imageHost ? '（' + data.imageHost + '）' : '';
            showToast('图床链接已用于 ' + data.visionModel + ' 视觉解题' + hostHint, 'success');
        } else {
            showToast('题目已提交解答', 'success');
        }
    } catch (err) {
        hideTyping();
        addBotMessage('题目图片处理失败：' + err.message, null, false, false);
        showToast(err.message, 'error');
    } finally {
        URL.revokeObjectURL(previewUrl);
        isSending = false;
        setQuestionUploadBusy(false);
        var fileInput = document.getElementById('questionImageInput');
        if (fileInput) fileInput.value = '';
    }
}

function promptQuestionImageLink() {
    if (!agent || isSending) return;
    var remitPage = (typeof RemitUpload !== 'undefined' && RemitUpload.REMIT_PAGE) ? RemitUpload.REMIT_PAGE : 'https://img.remit.ee/zh-CN';
    var raw = window.prompt('请粘贴 img.remit.ee 图片 HTTPS 链接\n（也可先在 ' + remitPage + ' 上传后复制）', '');
    if (!raw || !String(raw).trim()) return;
    sendQuestionImageUrl(String(raw).trim(), null, document.getElementById('messageInput').value.trim());
}

function initQuestionUpload() {
    var wrap = document.getElementById('questionUploadWrap');
    var fileInput = document.getElementById('questionImageInput');
    var uploadBtn = document.getElementById('questionUploadBtn');
    var linkBtn = document.getElementById('questionLinkBtn');
    if (!wrap || !fileInput || !uploadBtn) return;

    uploadBtn.addEventListener('click', function () {
        if (!agent || !isTeachingToolScene(agent)) return;
        fileInput.click();
    });

    if (linkBtn) {
        linkBtn.addEventListener('click', function () {
            if (!agent || !isTeachingToolScene(agent)) return;
            promptQuestionImageLink();
        });
    }

    fileInput.addEventListener('change', function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (!/^image\//i.test(file.type)) {
            showToast('请选择图片文件', 'error');
            fileInput.value = '';
            return;
        }
        if (file.size > 20 * 1024 * 1024) {
            showToast('图片不能超过 20MB', 'error');
            fileInput.value = '';
            return;
        }
        sendQuestionImage(file);
    });
}

/* 加载指定智能体数据并初始化对话 */
async function loadAgent(agentId) {
    var token = getToken();
    var headers = {};
    if (token) headers['Authorization'] = token;
    
    var res = await fetch(API_BASE + '/agents', { headers: headers });
    if (res.status === 401) {
        deleteCookie('user');
        window.location.href = 'login.html';
        return;
    }
    var agents = await res.json();
    allAgents = agents;
    currentAgentId = agentId;
    renderSidebar();
    agent = agents.find(function(a) { return a.id === agentId; });
    if (agent) {
        document.getElementById('agentName').innerText = agent.name;
        
        updateVoiceInputUI();

        var saved = await fetchChatSession(agentId);
        if (saved && saved.messages && saved.messages.length > 0) {
            restoreChatFromSession(saved);
        } else {
            showAgentWelcome();
        }
        startLearningSession();
        updateQuestionUploadUI();
    } else {
        agent = null;
        updateVoiceInputUI();
        updateQuestionUploadUI();
    }
}

/* 渲染侧边栏智能体列表 */
function renderSidebar() {
    var list = document.getElementById('sidebarAgentList');
    if (!list) return;
    list.innerHTML = allAgents.map(function(a) {
        var isActive = a.id === currentAgentId;
        var icon = agentIconMap[a.id] || '🤖';
        return '<div class="sidebar-agent' + (isActive ? ' active' : '') + '" data-id="' + a.id + '">' +
            '<span class="agent-icon">' + icon + '</span>' +
            '<div class="agent-info">' +
                '<div class="agent-name">' + escapeHtml(a.name) + '</div>' +
                '<div class="agent-scene">' + escapeHtml(a.sceneCat || '') + '</div>' +
            '</div>' +
            '</div>';
    }).join('');
    
    list.querySelectorAll('.sidebar-agent').forEach(function(item) {
        item.addEventListener('click', function() {
            var id = this.dataset.id;
            if (typeof isProfileSettingsOpen === 'function' && isProfileSettingsOpen()) {
                if (typeof closeProfileSettings === 'function') {
                    closeProfileSettings({ skipRestore: true, force: true });
                }
                if (id !== currentAgentId) {
                    switchAgent(id);
                } else {
                    renderSidebar();
                }
                return;
            }
            if (id !== currentAgentId) {
                switchAgent(id);
            }
        });
    });
}

/* 切换到另一个智能体 */
async function switchAgent(agentId) {
    stopSpeechPlayback();
    await stopVoiceRecordingIfActive();
    if (saveChatTimer) {
        clearTimeout(saveChatTimer);
        saveChatTimer = null;
    }
    await persistChatSession();
    endLearningSession();
    await loadAgent(agentId);
    var url = new URL(window.location);
    url.searchParams.set('agentId', agentId);
    window.history.replaceState({}, '', url);
}

/* 语音播放相关状态变量 */
var speechTimer = null;
var speechSessionId = 0;
var lastSpeechCancelAt = 0;
var autoVoiceToken = 0;
var currentSpeakingBtn = null;
var cachedSpeechVoices = [];
var currentAudioUrl = null;
var pendingVoiceBlob = null;
var currentAudio = null;
var currentReplayBtn = null;
var recordingStream = null;
var mediaRecorder = null;
var audioChunks = [];
var voiceCaptureFinalizing = false;

/* 加载系统 TTS 音色列表（Chrome 需异步触发 voiceschanged） */
function refreshSpeechVoices() {
    if (!window.speechSynthesis) return;
    cachedSpeechVoices = window.speechSynthesis.getVoices() || [];
}

function initSpeechVoices() {
    if (!window.speechSynthesis) return;
    refreshSpeechVoices();
    window.speechSynthesis.onvoiceschanged = refreshSpeechVoices;
    setTimeout(refreshSpeechVoices, 300);
}

/* 为中文/英文挑选更自然的系统音色 */
function pickSpeechVoice(lang) {
    var voices = cachedSpeechVoices.length
        ? cachedSpeechVoices
        : (window.speechSynthesis ? window.speechSynthesis.getVoices() : []);
    if (!voices.length) return null;

    var isZh = /^zh/i.test(lang);
    var prefix = isZh ? 'zh' : /^en/i.test(lang) ? 'en' : (lang || 'zh').split('-')[0].toLowerCase();

    var candidates = voices.filter(function(v) {
        var vl = (v.lang || '').toLowerCase().replace('_', '-');
        return vl === prefix || vl.indexOf(prefix + '-') === 0;
    });
    if (!candidates.length && isZh) {
        candidates = voices.filter(function(v) {
            return /zh|chinese|中文|普通话|国语|粤|吴/i.test((v.lang || '') + ' ' + (v.name || ''));
        });
    }
    if (!candidates.length) return null;

    var preferNames = isZh
        ? [/Xiaoxiao|晓晓/i, /Xiaoyi|晓伊/i, /Yunxi|云希/i, /Yunyang|云扬/i, /Tingting|婷婷/i, /Huihui|慧慧/i, /Yaoyao|瑶瑶/i, /Kangkang|康康/i]
        : [/Google US English/i, /Microsoft.*English/i, /Samantha/i, /Daniel/i];

    var i, j, matched;
    for (i = 0; i < preferNames.length; i++) {
        for (j = 0; j < candidates.length; j++) {
            if (preferNames[i].test(candidates[j].name)) return candidates[j];
        }
    }

    matched = candidates.filter(function(v) { return v.localService; });
    if (matched.length) return matched[0];
    return candidates[0];
}

function applyUtteranceVoice(utterance, lang) {
    var voice = pickSpeechVoice(lang);
    utterance.lang = lang;
    if (voice) utterance.voice = voice;
    if (/^zh/i.test(lang)) {
        utterance.rate = 0.92;
        utterance.pitch = 1.02;
    } else {
        utterance.rate = 0.98;
        utterance.pitch = 1.0;
    }
}

/* 停止当前朗读（新回复、切换智能体、用户发消息时调用） */
function stopSpeechPlayback() {
    speechSessionId++;
    clearSpeechTimer();
    var syn = window.speechSynthesis;
    if (syn && (syn.speaking || syn.pending)) {
        syn.cancel();
        lastSpeechCancelAt = Date.now();
    }
    if (currentSpeakingBtn) {
        currentSpeakingBtn.innerHTML = currentSpeakingBtn.getAttribute('data-label') || '朗读';
        currentSpeakingBtn = null;
    }
}

function getSpeechCancelCooldownMs() {
    return isEdgeBrowser() ? 580 : 400;
}

/** 自动播报：等 sendMessage 等触发的 cancel 冷却结束后再读，避免句首被吞 */
function scheduleAutoVoiceSpeak(btn, text, token) {
    function attempt() {
        if (token !== autoVoiceToken) return;
        var syn = window.speechSynthesis;
        var cooldown = getSpeechCancelCooldownMs();
        var elapsed = Date.now() - lastSpeechCancelAt;
        if (elapsed < cooldown) {
            setTimeout(attempt, cooldown - elapsed + 20);
            return;
        }
        if (syn && (syn.speaking || syn.pending)) {
            stopSpeechPlayback();
            setTimeout(attempt, cooldown);
            return;
        }
        speakText(btn, text);
    }
    attempt();
}

/* 停止全部语音：TTS、回听音频，并重置消息区朗读按钮 */
function stopAllChatVoicePlayback() {
    stopSpeechPlayback();
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
        currentAudio = null;
    }
    currentReplayBtn = null;
    document.querySelectorAll('#chatMessages .voice-msg-btn').forEach(function (btn) {
        var label = btn.getAttribute('data-label');
        if (label) {
            btn.innerHTML = label;
        } else if (btn.classList.contains('replay-btn')) {
            btn.innerHTML = '回听';
        } else {
            btn.innerHTML = '朗读';
        }
    });
}

window.stopChatVoicePlayback = stopAllChatVoicePlayback;

function finishSpeechPlayback(sessionId) {
    if (sessionId !== speechSessionId) return;
    if (speechTimer) {
        clearInterval(speechTimer);
        speechTimer = null;
    }
    if (currentSpeakingBtn) {
        currentSpeakingBtn.innerHTML = currentSpeakingBtn.getAttribute('data-label') || '朗读';
        currentSpeakingBtn = null;
    }
}

/* Chromium / Edge TTS：cancel 后立即 speak 会吞句首，靠延迟与单次预热修复（勿重复句首文字） */
function isEdgeBrowser() {
    return /Edg\//i.test(navigator.userAgent || '');
}

function getSpeechTiming() {
    if (isEdgeBrowser()) {
        return { startDelay: 320, partGap: 80, primeDelay: 100 };
    }
    return { startDelay: 150, partGap: 50, primeDelay: 75 };
}

function clearSpeechTimer() {
    if (speechTimer) {
        clearInterval(speechTimer);
        speechTimer = null;
    }
}

function beginSpeechSession(skipCancel) {
    clearSpeechTimer();
    speechSessionId++;
    if (!skipCancel && window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }
    return speechSessionId;
}

function primeChromiumSpeech(sessionId, delayMs) {
    setTimeout(function() {
        if (sessionId !== speechSessionId) return;
        var syn = window.speechSynthesis;
        if (!syn || !syn.speaking) return;
        try {
            if (syn.paused) syn.resume();
            else {
                syn.pause();
                syn.resume();
            }
        } catch (e) { /* ignore */ }
    }, delayMs);
}

function startSpeechKeepalive(sessionId, partsLength, getIndex) {
    clearSpeechTimer();
    var lastPrime = 0;
    speechTimer = setInterval(function() {
        if (sessionId !== speechSessionId) {
            clearSpeechTimer();
            return;
        }
        var syn = window.speechSynthesis;
        if (!syn) return;
        if (syn.speaking) {
            var now = Date.now();
            if (now - lastPrime > 8000) {
                lastPrime = now;
                primeChromiumSpeech(sessionId, 0);
            }
        } else if (getIndex() >= partsLength) {
            clearSpeechTimer();
        }
    }, 4000);
}

/* 使用 Web Speech API 朗读文本，支持中英混合 */
function speakText(btn, text, options) {
    options = options || {};
    if (!window.speechSynthesis) return;

    var syn = window.speechSynthesis;
    if (currentSpeakingBtn === btn && syn.speaking) {
        stopSpeechPlayback();
        return;
    }

    if (options.waitAfterCancel) {
        var waitMs = getSpeechCancelCooldownMs() - (Date.now() - lastSpeechCancelAt);
        if (waitMs > 0 || (syn && (syn.speaking || syn.pending))) {
            setTimeout(function() {
                speakText(btn, text, { waitAfterCancel: true });
            }, Math.max(waitMs, 40) + (syn && (syn.speaking || syn.pending) ? 80 : 0));
            return;
        }
    }

    var sessionId;
    if (syn.speaking || syn.pending || currentSpeakingBtn) {
        sessionId = beginSpeechSession(false);
    } else {
        sessionId = beginSpeechSession(true);
    }

    refreshSpeechVoices();
    var cleaned = sanitizeTextForSpeech(text);
    var parts = splitTextByLanguage(cleaned);
    if (!parts.some(function(p) { return isSpeakableFragment(p.text); })) {
        btn.innerHTML = btn.getAttribute('data-label') || '朗读';
        return;
    }
    var index = 0;
    var spokeFirst = false;
    var timing = getSpeechTiming();
    currentSpeakingBtn = btn;
    if (!btn.getAttribute('data-label')) {
        btn.setAttribute('data-label', btn.innerHTML);
    }
    btn.innerHTML = '停止';

    function speakUtterance(part, isFirstSegment) {
        var utterance = new SpeechSynthesisUtterance(part.text.trim());
        applyUtteranceVoice(utterance, part.lang);

        function onPartDone() {
            if (sessionId !== speechSessionId) return;
            setTimeout(speakPart, timing.partGap);
        }
        utterance.onend = onPartDone;
        utterance.onerror = onPartDone;
        syn.resume();
        syn.speak(utterance);
        if (isFirstSegment && timing.primeDelay) {
            primeChromiumSpeech(sessionId, timing.primeDelay);
        }
    }

    function speakPart() {
        if (sessionId !== speechSessionId || !currentSpeakingBtn) {
            finishSpeechPlayback(sessionId);
            return;
        }
        if (index >= parts.length) {
            finishSpeechPlayback(sessionId);
            return;
        }

        var part = parts[index++];
        if (!isSpeakableFragment(part.text)) {
            speakPart();
            return;
        }

        var isFirst = !spokeFirst;
        spokeFirst = true;
        speakUtterance(part, isFirst);
    }

    syn.resume();
    setTimeout(function() {
        if (sessionId !== speechSessionId) return;
        speakPart();
        startSpeechKeepalive(sessionId, parts.length, function() { return index; });
    }, timing.startDelay);
}

/* 朗读前清理：去掉分隔线、Markdown 符号等不应念出的内容 */
function sanitizeTextForSpeech(text) {
    if (!text) return '';
    var s = String(text);

    s = s.replace(/^[\t ]*[-*_=~#]{3,}[\t ]*$/gm, ' ');
    s = s.replace(/[-–—_=~]{2,}/g, ' ');
    s = s.replace(/(?:[*#`~^|\\]){2,}/g, ' ');
    s = s.replace(/^[\t ]*#{1,6}[\t ]+/gm, '');
    s = s.replace(/\*\*([^*]+)\*\*/g, '$1');
    s = s.replace(/\*([^*\n]+)\*/g, '$1');
    s = s.replace(/__([^_]+)__/g, '$1');
    s = s.replace(/_([^_\n]+)_/g, '$1');
    s = s.replace(/`([^`]+)`/g, '$1');
    s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
    s = s.replace(/^[\t ]*[-*+•][\t ]+/gm, '');
    s = s.replace(/^[\t ]*\d+[.)][\t ]+/gm, '');
    s = s.replace(/[（(][^\n）)]{0,80}[）)]/g, function(m) {
        return /https?:\/\//i.test(m) ? ' ' : m;
    });
    s = s.replace(/https?:\/\/\S+/gi, ' ');
    s = s.replace(/[ \t]{2,}/g, ' ');
    s = s.replace(/\n{3,}/g, '\n\n');
    return s.trim();
}

function isSpeakableFragment(text) {
    return text && /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaffa-zA-Z0-9]/.test(text);
}

/* 判断字符应使用的朗读语言（中文语境下数字用中文读法，非拉丁字母不单独切英文段） */
function getSpeechLangForChar(ch) {
    if (/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/.test(ch)) return 'zh-CN';
    if (/[a-zA-Z]/.test(ch)) return 'en-US';
    if (/[0-9０-９]/.test(ch)) return isEnglishAgent ? 'en-US' : 'zh-CN';
    return isEnglishAgent ? 'en-US' : 'zh-CN';
}

/* 将文本按中英文分段，返回带语言标记的片段数组 */
function splitTextByLanguage(text) {
    var parts = [];
    var current = '';
    var currentLang = null;

    function pushCurrent() {
        if (!current.trim()) return;
        parts.push({ text: current, lang: currentLang });
        current = '';
        currentLang = null;
    }

    for (var i = 0; i < text.length; i++) {
        var ch = text[i];
        var lang = getSpeechLangForChar(ch);
        if (currentLang === null) {
            currentLang = lang;
            current = ch;
        } else if (lang === currentLang) {
            current += ch;
        } else {
            pushCurrent();
            currentLang = lang;
            current = ch;
        }
    }
    pushCurrent();

    if (parts.length === 0 && isSpeakableFragment(text)) {
        parts.push({ text: text, lang: 'zh-CN' });
    }
    return parts;
}

function releaseRecordingStream() {
    if (recordingStream) {
        recordingStream.getTracks().forEach(function (t) { t.stop(); });
        recordingStream = null;
    }
}

/* 开始音频录制 */
function startAudioRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    releaseRecordingStream();
    audioChunks = [];
    pendingVoiceBlob = null;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        recordingStream = stream;
        var mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : 'audio/webm';
        try {
            mediaRecorder = new MediaRecorder(stream, { mimeType: mime });
        } catch (e) {
            mediaRecorder = new MediaRecorder(stream);
        }
        mediaRecorder.ondataavailable = function (e) {
            if (e.data && e.data.size > 0) audioChunks.push(e.data);
        };
        mediaRecorder.onstop = function () {
            if (audioChunks.length) {
                var blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
                pendingVoiceBlob = blob;
                if (currentAudioUrl) URL.revokeObjectURL(currentAudioUrl);
                currentAudioUrl = URL.createObjectURL(blob);
            }
            audioChunks = [];
            releaseRecordingStream();
        };
        mediaRecorder.start(200);
    }).catch(function (err) {
        console.log('无法录制音频:', err);
    });
}

/* 停止音频录制并生成 Blob 回调 */
function stopAudioRecording(callback) {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
        var recorder = mediaRecorder;
        var prevOnStop = recorder.onstop;
        recorder.onstop = function () {
            if (typeof prevOnStop === 'function') prevOnStop();
            if (callback) callback();
        };
        recorder.stop();
    } else {
        releaseRecordingStream();
        if (callback) callback();
    }
}

function playAudioFromUrl(btn, audioUrl, revokeOnEnd) {
    if (currentAudio && currentReplayBtn === btn) {
        currentAudio.pause();
        currentAudio = null;
        currentReplayBtn = null;
        btn.innerHTML = btn.getAttribute('data-label') || '回听';
        if (revokeOnEnd) URL.revokeObjectURL(audioUrl);
        return;
    }
    stopAllChatVoicePlayback();
    var audio = new Audio(audioUrl);
    currentAudio = audio;
    currentReplayBtn = btn;
    if (!btn.getAttribute('data-label')) {
        btn.setAttribute('data-label', btn.innerHTML);
    }
    btn.innerHTML = '停止';
    audio.onended = function () {
        btn.innerHTML = btn.getAttribute('data-label') || '回听';
        currentAudio = null;
        currentReplayBtn = null;
        if (revokeOnEnd) URL.revokeObjectURL(audioUrl);
    };
    audio.onerror = function () {
        btn.innerHTML = btn.getAttribute('data-label') || '回听';
        currentAudio = null;
        currentReplayBtn = null;
        if (revokeOnEnd) URL.revokeObjectURL(audioUrl);
        showToast('无法播放录音', 'error');
    };
    audio.play().catch(function () {
        btn.innerHTML = btn.getAttribute('data-label') || '回听';
        currentAudio = null;
        currentReplayBtn = null;
        showToast('无法播放录音', 'error');
    });
}

/* 播放用户录制的音频（支持需登录的录音接口） */
function playAudio(btn, audioUrl) {
    if (!audioUrl) {
        showToast('暂无录音可回放', 'info');
        return;
    }
    var needsAuth = audioUrl.indexOf('/chat/voice/') !== -1 || audioUrl.indexOf('/api/chat/voice/') !== -1;
    if (!needsAuth) {
        playAudioFromUrl(btn, audioUrl, false);
        return;
    }
    var fetchUrl = audioUrl.indexOf('http') === 0 ? audioUrl : (window.location.origin + audioUrl);
    var token = getToken();
    var headers = token ? { Authorization: token } : {};
    fetch(fetchUrl, { headers: headers, credentials: 'same-origin' })
        .then(function (res) {
            if (!res.ok) throw new Error('加载录音失败');
            return res.blob();
        })
        .then(function (blob) {
            playAudioFromUrl(btn, URL.createObjectURL(blob), true);
        })
        .catch(function () {
            showToast('无法播放录音', 'error');
        });
}

async function uploadVoiceRecording(blob, agentId) {
    var form = new FormData();
    form.append('audio', blob, 'recording.webm');
    form.append('agentId', agentId || '');
    var token = getToken();
    var headers = {};
    if (token) headers.Authorization = token;
    var res = await fetch(API_BASE + '/chat/voice-upload', {
        method: 'POST',
        headers: headers,
        body: form
    });
    if (res.status === 401) {
        deleteCookie('user');
        window.location.href = 'login.html';
        throw new Error('登录已过期');
    }
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.error || '录音保存失败');
    return { recordingId: data.recordingId };
}

function updateLastUserVoiceSpeech(speechAnalysis) {
    if (!speechAnalysis) return;
    for (var i = displayLog.length - 1; i >= 0; i--) {
        if (displayLog[i].role === 'user' && displayLog[i].isVoice) {
            displayLog[i].speechAnalysis = speechAnalysis;
            break;
        }
    }
    var container = document.getElementById('chatMessages');
    if (!container) return;
    var userMsgs = container.querySelectorAll('.user-message');
    var div = userMsgs[userMsgs.length - 1];
    if (!div) return;
    var oldFb = div.querySelector('.speech-feedback');
    var fbHtml = speechFeedbackHtml(speechAnalysis);
    if (oldFb) {
        oldFb.outerHTML = fbHtml;
    } else if (fbHtml) {
        var tag = div.querySelector('.input-method-tag');
        if (tag) tag.insertAdjacentHTML('beforebegin', fbHtml);
        else {
            var content = div.querySelector('.message-content');
            if (content) content.insertAdjacentHTML('afterend', fbHtml);
        }
    }
    scheduleSaveChatSession();
}

/* 在聊天区域添加一条用户消息 */
function addUserMessage(text, isVoice, audioId, speechAnalysis) {
    var ts = nowTimestamp();
    renderUserMessageUI(text, !!isVoice, ts, audioId || '', speechAnalysis || null);
    conversationHistory.push({ role: 'user', content: text });
    var entry = { role: 'user', type: 'text', text: text, isVoice: !!isVoice, at: ts };
    if (audioId) entry.audioId = audioId;
    if (speechAnalysis) entry.speechAnalysis = speechAnalysis;
    displayLog.push(entry);
    scheduleSaveChatSession();
    if (currentAudioUrl) {
        URL.revokeObjectURL(currentAudioUrl);
        currentAudioUrl = null;
    }
    pendingVoiceBlob = null;
}

/* HTML 转义，防止 XSS 攻击 */
function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/* 在聊天区域添加一条机器人/智能体消息 */
function addBotMessage(text, speechAnalysis, skipHistory, isAiContent) {
    var container = document.getElementById('chatMessages');
    if (!container) {
        console.error('chatMessages container not found');
        return;
    }
    var div = document.createElement('div');
    div.className = 'message bot-message';
    var ts = skipHistory ? null : nowTimestamp();
    div.innerHTML = buildBotMessageHtml(text, speechAnalysis, ts, isAiContent);
    container.appendChild(div);
    if (window.ChatFormat) ChatFormat.applyToMessageElement(div);
    container.scrollTop = container.scrollHeight;

    if (!skipHistory) {
        conversationHistory.push({ role: 'assistant', content: text });
        displayLog.push({ role: 'assistant', type: 'text', text: text, at: ts });
        scheduleSaveChatSession();
    }
    
    if (autoVoice) {
        var token = ++autoVoiceToken;
        var voiceBtn = div.querySelector('.voice-msg-btn');
        if (voiceBtn) scheduleAutoVoiceSpeak(voiceBtn, text, token);
    }
}

/* 显示"AI 思考中"加载提示 */
function showTyping() {
    var container = document.getElementById('chatMessages');
    var div = document.createElement('div');
    div.className = 'message bot-message';
    div.id = 'typing-indicator';
    div.innerHTML = window.AiGenerated
        ? AiGenerated.typingBubbleHtml()
        : '<div class="message-bubble typing">AI 正在思考…</div>';
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

/* 隐藏"AI 思考中"加载提示 */
function hideTyping() {
    var typing = document.getElementById('typing-indicator');
    if (typing) typing.remove();
}

/* 发送消息到后端并处理回复 */
async function sendMessage(isVoice) {
    isVoice = isVoice || false;
    var input = document.getElementById('messageInput');
    if (!agent) return;

    if (isRecording || (mediaRecorder && mediaRecorder.state === 'recording')) {
        isVoice = true;
        await finalizeVoiceRecording();
    }

    var msg = input.value.trim();
    if (!msg) return;
    stopSpeechPlayback();
    input.value = '';

    if (!isVoice && isVoiceInteractionAgent(agent) && pendingVoiceBlob) {
        isVoice = true;
    }

    var audioId = null;
    if (isVoice && pendingVoiceBlob) {
        try {
            var uploaded = await uploadVoiceRecording(pendingVoiceBlob, agent.id);
            audioId = uploaded.recordingId;
        } catch (err) {
            console.warn('录音上传失败:', err.message);
            showToast('录音保存失败，仍可继续对话', 'info');
        }
    }

    addUserMessage(msg, isVoice, audioId, null);
    showTyping();

    try {
        var token = getToken();
        var headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = token;
        
        var voiceCapable = isVoiceInteractionAgent(agent);
        var speechLang = voiceCapable ? document.getElementById('speechLang').value : 'zh-CN';

        var response = await fetch(API_BASE + '/chat', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({
                agentId: agent.id,
                messages: conversationHistory,
                analyzeSpeech: voiceCapable && isVoice,
                speechLang: speechLang
            })
        });
        
        if (response.status === 401) {
            deleteCookie('user');
            window.location.href = 'login.html';
            return;
        }
        
        var data = await response.json();
        hideTyping();
        if (isVoice && data.speechAnalysis) {
            updateLastUserVoiceSpeech(data.speechAnalysis);
        }
        addBotMessage(data.reply, null);
    } catch (err) {
        hideTyping();
        addBotMessage('请求失败：' + err.message, null, false, false);
    }
}

/* 初始化浏览器语音识别功能 */
function initVoiceInput() {
    var voiceBtn = document.getElementById('voiceInputBtn');
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        voiceBtn.style.opacity = '0.5';
        voiceBtn.title = '您的浏览器不支持语音识别';
        voiceBtn.style.cursor = 'not-allowed';
        return;
    }

    var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;

    voiceBtn.addEventListener('click', toggleRecording);

    var micSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>';
    var stopSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>';

    recognition.onstart = function() {
        isRecording = true;
        voiceBtn.classList.add('recording');
        voiceBtn.innerHTML = stopSvg;
        document.getElementById('messageInput').placeholder = '正在聆听...';
    };

    recognition.onend = function() {
        if (isRecording && !voiceCaptureFinalizing) {
            try { recognition.start(); } catch (e) { /* ignore */ }
        } else if (!voiceCaptureFinalizing) {
            resetVoiceInputButtonUI();
        }
    };

    recognition.onresult = function(event) {
        var finalTranscript = '';
        var interimTranscript = '';
        
        for (var i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript;
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }
        document.getElementById('messageInput').value = finalTranscript + interimTranscript;
    };

    recognition.onerror = function(event) {
        isRecording = false;
        voiceBtn.classList.remove('recording');
        voiceBtn.innerHTML = micSvg;
        if (mediaRecorder && mediaRecorder.state === 'recording') {
            mediaRecorder.stop();
            if (mediaRecorder.stream) {
                mediaRecorder.stream.getTracks().forEach(function(t) { t.stop(); });
            }
        }
        if (event.error === 'not-allowed') {
            alert('请允许麦克风权限以使用语音输入功能');
        }
    };
}

/* 切换语音录制状态（开始/停止） */
function toggleRecording() {
    if (!agent || !isVoiceInteractionAgent(agent)) return;
    if (!recognition) return;
    
    if (isRecording) {
        isRecording = false;
        voiceCaptureFinalizing = true;
        recognition.stop();
        stopAudioRecording(function () {
            voiceCaptureFinalizing = false;
            resetVoiceInputButtonUI();
            var input = document.getElementById('messageInput');
            if (input.value.trim() && !isSending) {
                isSending = true;
                sendMessage(true).finally(function () { isSending = false; });
            }
        });
    } else {
        recognition.lang = document.getElementById('speechLang').value;
        recognition.start();
        startAudioRecording();
    }
}

/* 初始化自动播报开关按钮 */
function initVoiceControl() {
    var btn = document.getElementById('voiceToggleBtn');
    if (!btn) return;
    if (autoVoice) {
        btn.classList.add('active');
        btn.innerHTML = '自动播报(开)';
    } else {
        btn.classList.remove('active');
        btn.innerHTML = '自动播报(关)';
    }
    btn.addEventListener('click', function() {
        autoVoice = !autoVoice;
        if (autoVoice) {
            btn.classList.add('active');
            btn.innerHTML = '自动播报(开)';
        } else {
            btn.classList.remove('active');
            btn.innerHTML = '自动播报(关)';
            stopSpeechPlayback();
        }
    });
}

/* 初始化消息区域朗读/回听按钮的事件委托 */
function initVoiceButtons() {
    var container = document.getElementById('chatMessages');
    if (container._voiceClickBound) return;
    container._voiceClickBound = true;
    container.addEventListener('click', function (e) {
        var replayBtn = e.target.closest('.replay-btn');
        if (replayBtn) {
            e.preventDefault();
            e.stopPropagation();
            playAudio(replayBtn, replayBtn.getAttribute('data-audio'));
            return;
        }
        var btn = e.target.closest('.voice-msg-btn');
        if (!btn) return;
        var audioUrl = btn.getAttribute('data-audio');
        if (audioUrl) {
            e.preventDefault();
            playAudio(btn, audioUrl);
            return;
        }
        var text = '';
        var msgEl = btn.closest('.message');
        if (msgEl) {
            var bubble = msgEl.querySelector('.message-bubble');
            if (bubble) text = (bubble.textContent || '').trim();
        }
        if (!text) text = (btn.getAttribute('data-text') || '').trim();
        if (text) speakText(btn, text);
    });
}

/* 加载并渲染当前登录用户信息 */
function loadUserInfo() {
    var user = getUser();
    if (user) {
        document.getElementById('userName').textContent = user.username;
        var roleSpan = document.getElementById('userRole');
        roleSpan.textContent = user.role === 'teacher' ? '教师' : '学生';
        roleSpan.className = 'role-badge' + (user.role === 'teacher' ? ' teacher' : '');
        
        var sidebarRole = document.getElementById('sidebarRoleTag');
        if (sidebarRole) {
            sidebarRole.textContent = user.role === 'teacher' ? '教师' : '学生';
        }
        
        var actionBtn = document.getElementById('actionBtn');
        var logoutBtn = document.getElementById('logoutBtn');
        if (user.role === 'teacher') {
            if (actionBtn) {
                actionBtn.textContent = '返回';
                actionBtn.classList.remove('hidden');
            }
            if (logoutBtn) logoutBtn.classList.add('hidden');
        } else {
            if (actionBtn) actionBtn.classList.add('hidden');
            if (logoutBtn) logoutBtn.classList.remove('hidden');
            var reportNav = document.getElementById('reportNavBtn');
            if (reportNav) reportNav.classList.remove('hidden');
            loadPrivacyBadge();
        }
    }
}

async function loadPrivacyBadge() {
    var badge = document.getElementById('privacyBadge');
    if (!badge) return;
    try {
        var res = await fetch(API_BASE + '/privacy/status');
        var data = await res.json();
        if (!data.enabled) return;
        badge.classList.remove('hidden');
        badge.title =
            (data.complianceNote || '') +
            '\n' +
            (data.remotePayload || '') +
            '\n' +
            (data.gradientUpload || '');
    } catch (e) {
        badge.classList.remove('hidden');
    }
}

/* 页面初始化入口函数 */
async function initPage() {
    await checkLogin();
    loadUserInfo();
    
    var actionBtn = document.getElementById('actionBtn');
    if (actionBtn) {
        actionBtn.addEventListener('click', function() {
            var user = getUser();
            if (user && user.role === 'teacher') {
                window.location.href = 'index.html';
            }
        });
    }

    if (typeof initProfileSettings === 'function') {
        initProfileSettings({
            chatMainStack: true,
            onOpen: stopAllChatVoicePlayback,
            pageTitleEl: '#agentName',
            pageTitleOpen: '⚙️ 个人设置',
            captureState: function () {
                var el = document.getElementById('agentName');
                return el ? el.textContent : '';
            },
            restoreState: function (title) {
                var el = document.getElementById('agentName');
                if (el && title) el.textContent = title;
                renderSidebar();
            }
        });
    }

    var agentId = getQueryParam('agentId') || '1';
    try {
        var token = getToken();
        var iconHeaders = {};
        if (token) iconHeaders['Authorization'] = token;
        var iconRes = await fetch(API_BASE + '/agent-icons', { headers: iconHeaders });
        agentIconMap = await iconRes.json();
    } catch (e) {}
    await loadAgent(agentId);

    document.getElementById('sendBtn').addEventListener('click', function() { sendMessage(false); });
    document.getElementById('messageInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') sendMessage(false);
    });
    
    initSpeechVoices();
    initVoiceInput();
    initVoiceControl();
    initVoiceButtons();
    initQuestionUpload();

    var clearChatBtn = document.getElementById('clearChatBtn');
    if (clearChatBtn) {
        clearChatBtn.addEventListener('click', function () {
            clearCurrentChat();
        });
    }

    window.addEventListener('beforeunload', function () {
        if (saveChatTimer) {
            clearTimeout(saveChatTimer);
            saveChatTimer = null;
        }
        persistChatSession();
        endLearningSession();
    });
    document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'hidden') endLearningSession();
    });
    
    // 移动端侧边栏切换
    var sidebarToggle = document.getElementById('sidebarToggle');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', function() {
            var sidebar = document.getElementById('sidebar');
            sidebar.classList.toggle('open');
            this.innerHTML = sidebar.classList.contains('open') ? '✕' : '☰';
        });
    }
}

/* DOM 加载完成后执行页面初始化 */
document.addEventListener('DOMContentLoaded', initPage);