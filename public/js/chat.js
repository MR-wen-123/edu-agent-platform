/* 全局配置和状态变量 */
var API_BASE = '/api';
var agent = null;
var conversationHistory = [];
var autoVoice = true;
var recognition = null;
var isRecording = false;
var isEnglishAgent = false;
var isSending = false;
var allAgents = [];
var currentAgentId = null;
var agentIconMap = { "1": "📜", "2": "🎓", "3": "🗣️", "1778778615423": "✏️" };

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
        
        isEnglishAgent = agent.name.indexOf('英语') !== -1 || agent.systemPrompt.indexOf('English') !== -1 || agent.systemPrompt.indexOf('口语') !== -1;
        
        var langSelect = document.getElementById('speechLang');
        if (isEnglishAgent) {
            langSelect.value = 'en-US';
            langSelect.disabled = true;
        } else {
            langSelect.value = 'zh-CN';
            langSelect.disabled = false;
        }
        
        // 替换默认欢迎语
        var container = document.getElementById('chatMessages');
        if (container) {
            container.innerHTML = '';
        }
        conversationHistory = [];
        if (agent.welcomeMsg && agent.welcomeMsg.trim()) {
            addBotMessage(agent.welcomeMsg, null, true);
        } else {
            addBotMessage('您好！我是您的智能体助手，请问有什么可以帮助您？', null, true);
        }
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
            if (id !== currentAgentId) {
                switchAgent(id);
            }
        });
    });
}

/* 切换到另一个智能体 */
function switchAgent(agentId) {
    window.speechSynthesis.cancel();
    loadAgent(agentId);
    // 更新URL参数
    var url = new URL(window.location);
    url.searchParams.set('agentId', agentId);
    window.history.replaceState({}, '', url);
}

/* 语音播放相关状态变量 */
var speechTimer = null;
var currentSpeakingBtn = null;
var currentAudioUrl = null;
var currentAudio = null;
var mediaRecorder = null;
var audioChunks = [];

/* 使用 Web Speech API 朗读文本，支持中英混合 */
function speakText(btn, text) {
    if (!window.speechSynthesis) return;

    if (currentSpeakingBtn === btn) {
        if (speechTimer) { clearInterval(speechTimer); speechTimer = null; }
        currentSpeakingBtn = null;
        window.speechSynthesis.cancel();
        window.speechSynthesis.cancel();
        btn.innerHTML = btn.getAttribute('data-label') || '朗读';
        return;
    }

    window.speechSynthesis.cancel();
    if (speechTimer) {
        clearInterval(speechTimer);
        speechTimer = null;
    }
    if (currentSpeakingBtn) {
        currentSpeakingBtn.innerHTML = currentSpeakingBtn.getAttribute('data-label') || '朗读';
        currentSpeakingBtn = null;
    }

    var parts = splitTextByLanguage(text);
    var index = 0;
    currentSpeakingBtn = btn;
    if (!btn.getAttribute('data-label')) {
        btn.setAttribute('data-label', btn.innerHTML);
    }
    btn.innerHTML = '停止';

    function speakPart() {
        if (!currentSpeakingBtn || index >= parts.length) {
            if (currentSpeakingBtn) {
                currentSpeakingBtn.innerHTML = currentSpeakingBtn.getAttribute('data-label') || '朗读';
            }
            currentSpeakingBtn = null;
            if (speechTimer) { clearInterval(speechTimer); speechTimer = null; }
            return;
        }
        var part = parts[index];
        var utterance = new SpeechSynthesisUtterance(part.text);
        utterance.lang = part.lang;
        utterance.rate = 1.0;
        utterance.onend = speakPart;
        utterance.onerror = speakPart;
        window.speechSynthesis.speak(utterance);
        index++;
    }

    speakPart();

    speechTimer = setInterval(function() {
        if (window.speechSynthesis.speaking) {
            if (window.speechSynthesis.paused) {
                window.speechSynthesis.resume();
            } else {
                window.speechSynthesis.pause();
                window.speechSynthesis.resume();
            }
        } else {
            clearInterval(speechTimer);
            speechTimer = null;
        }
    }, 5000);
}

/* 将文本按中英文分段，返回带语言标记的片段数组 */
function splitTextByLanguage(text) {
    var parts = [];
    var current = '';
    var currentIsChinese = null;

    for (var i = 0; i < text.length; i++) {
        var ch = text[i];
        var isChinese = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/.test(ch);

        if (currentIsChinese === null) {
            currentIsChinese = isChinese;
            current = ch;
        } else if (isChinese === currentIsChinese) {
            current += ch;
        } else {
            if (current.trim()) {
                parts.push({ text: current, lang: currentIsChinese ? 'zh-CN' : 'en-US' });
            }
            currentIsChinese = isChinese;
            current = ch;
        }
    }

    if (current.trim()) {
        parts.push({ text: current, lang: currentIsChinese ? 'zh-CN' : 'en-US' });
    }
    if (parts.length === 0) {
        parts.push({ text: text, lang: 'zh-CN' });
    }
    return parts;
}

/* 开始音频录制 */
function startAudioRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    audioChunks = [];
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function(stream) {
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = function(e) {
            if (e.data.size > 0) audioChunks.push(e.data);
        };
        mediaRecorder.start();
    }).catch(function(err) {
        console.log('无法录制音频:', err);
    });
}

/* 停止音频录制并生成 Blob 回调 */
function stopAudioRecording(callback) {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.onstop = function() {
            var blob = new Blob(audioChunks, { type: 'audio/webm' });
            currentAudioUrl = URL.createObjectURL(blob);
            audioChunks = [];
            if (mediaRecorder.stream) {
                mediaRecorder.stream.getTracks().forEach(function(t) { t.stop(); });
            }
            if (callback) callback();
        };
        mediaRecorder.stop();
    } else {
        if (callback) callback();
    }
}

/* 播放用户录制的音频 */
function playAudio(btn, audioUrl) {
    if (currentAudio && !currentAudio.paused) {
        currentAudio.pause();
        currentAudio = null;
        btn.innerHTML = btn.getAttribute('data-label') || '回听';
        return;
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (currentSpeakingBtn) {
        currentSpeakingBtn.innerHTML = currentSpeakingBtn.getAttribute('data-label') || '朗读';
        currentSpeakingBtn = null;
    }
    var audio = new Audio(audioUrl);
    currentAudio = audio;
    if (!btn.getAttribute('data-label')) {
        btn.setAttribute('data-label', btn.innerHTML);
    }
    btn.innerHTML = '停止';
    audio.onended = function() {
        btn.innerHTML = btn.getAttribute('data-label') || '回听';
        currentAudio = null;
    };
    audio.onerror = function() {
        btn.innerHTML = btn.getAttribute('data-label') || '回听';
        currentAudio = null;
    };
    audio.play();
}

/* 在聊天区域添加一条用户消息 */
function addUserMessage(text, isVoice) {
    var container = document.getElementById('chatMessages');
    var div = document.createElement('div');
    div.className = 'message user-message';
    var html = '<div class="message-bubble">' + escapeHtml(text) + '</div>';
    if (isVoice) {
        var audioAttr = currentAudioUrl ? ' data-audio="' + currentAudioUrl + '"' : '';
        html += '<div class="input-method-tag"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg> 语音输入 <button class="voice-msg-btn replay-btn"' + audioAttr + ' data-text="' + escapeHtml(text) + '">回听</button></div>';
    }
    div.innerHTML = html;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
    conversationHistory.push({ role: 'user', content: text });
    currentAudioUrl = null;
}

/* HTML 转义，防止 XSS 攻击 */
function escapeHtml(text) {
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/* 在聊天区域添加一条机器人/智能体消息 */
function addBotMessage(text, speechAnalysis, skipHistory) {
    var container = document.getElementById('chatMessages');
    if (!container) {
        console.error('chatMessages container not found');
        return;
    }
    var div = document.createElement('div');
    div.className = 'message bot-message';
    
    var content = '<div class="message-bubble">' + escapeHtml(text) + '</div>';
    
    if (speechAnalysis) {
        content += '<div class="speech-feedback">';
        content += '<span class="speech-score">发音评分: ' + speechAnalysis.score + '分</span>';
        if (speechAnalysis.corrections && speechAnalysis.corrections.length > 0) {
            content += '<br><strong>纠正建议:</strong>';
            speechAnalysis.corrections.forEach(function(c) {
                content += '<br><span class="speech-correction">"' + escapeHtml(c.original) + '"</span> -> <span class="speech-suggestion">"' + escapeHtml(c.corrected) + '"</span>';
            });
        }
        if (speechAnalysis.suggestions && speechAnalysis.suggestions.length > 0) {
            content += '<br><strong>改进建议:</strong>' + speechAnalysis.suggestions.join('; ');
        }
        content += '</div>';
    }
    
    content += '<button class="voice-msg-btn" data-text="' + escapeHtml(text) + '">朗读</button>';
    
    div.innerHTML = content;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
    
    if (!skipHistory) {
        conversationHistory.push({ role: 'assistant', content: text });
    }
    
    if (autoVoice) {
        setTimeout(function() {
            var voiceBtn = div.querySelector('.voice-msg-btn');
            if (voiceBtn) speakText(voiceBtn, text);
        }, 500);
    }
}

/* 显示"AI 思考中"加载提示 */
function showTyping() {
    var container = document.getElementById('chatMessages');
    var div = document.createElement('div');
    div.className = 'message bot-message';
    div.id = 'typing-indicator';
    div.innerHTML = '<div class="message-bubble typing">AI 正在思考...</div>';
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
    var msg = input.value.trim();
    if (!msg || !agent) return;
    addUserMessage(msg, isVoice);
    input.value = '';
    showTyping();

    try {
        var token = getToken();
        var headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = token;
        
        var speechLang = document.getElementById('speechLang').value;
        
        var response = await fetch(API_BASE + '/chat', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({ 
                agentId: agent.id, 
                messages: conversationHistory,
                analyzeSpeech: isVoice,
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
        addBotMessage(data.reply, data.speechAnalysis);
    } catch (err) {
        hideTyping();
        addBotMessage('请求失败：' + err.message, null);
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
        if (isRecording) {
            recognition.start();
        } else {
            voiceBtn.classList.remove('recording');
            voiceBtn.innerHTML = micSvg;
            document.getElementById('messageInput').placeholder = '输入您的问题...';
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
    if (!recognition) return;
    
    if (isRecording) {
        isRecording = false;
        recognition.stop();
        stopAudioRecording(function() {
            var input = document.getElementById('messageInput');
            if (input.value.trim() && !isSending) {
                isSending = true;
                sendMessage(true);
                isSending = false;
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
    btn.addEventListener('click', function() {
        autoVoice = !autoVoice;
        if (autoVoice) {
            btn.classList.add('active');
            btn.innerHTML = '自动播报(开)';
        } else {
            btn.classList.remove('active');
            btn.innerHTML = '自动播报(关)';
            window.speechSynthesis.cancel();
        }
    });
}

/* 初始化消息区域朗读/回听按钮的事件委托 */
function initVoiceButtons() {
    var container = document.getElementById('chatMessages');
    container.addEventListener('click', function(e) {
        var btn = e.target.closest('.voice-msg-btn');
        if (btn) {
            var audioUrl = btn.getAttribute('data-audio');
            if (audioUrl) {
                playAudio(btn, audioUrl);
            } else {
                var text = btn.getAttribute('data-text') || btn.parentElement.querySelector('.message-bubble').textContent;
                speakText(btn, text);
            }
        }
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
        if (user.role === 'teacher') {
            actionBtn.textContent = '返回';
        } else {
            actionBtn.textContent = '退出';
        }
    }
}

/* 页面初始化入口函数 */
async function initPage() {
    await checkLogin();
    loadUserInfo();
    
    document.getElementById('actionBtn').addEventListener('click', function() {
        var user = getUser();
        if (user && user.role === 'teacher') {
            window.location.href = 'index.html';
        } else {
            deleteCookie('user');
            window.location.href = 'login.html';
        }
    });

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
    
    initVoiceInput();
    initVoiceControl();
    initVoiceButtons();
    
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