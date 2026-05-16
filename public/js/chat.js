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
var learningSessionStart = 0;
var learningSessionAgent = null;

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
        startLearningSession();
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
    stopSpeechPlayback();
    endLearningSession();
    loadAgent(agentId);
    // 更新URL参数
    var url = new URL(window.location);
    url.searchParams.set('agentId', agentId);
    window.history.replaceState({}, '', url);
}

/* 语音播放相关状态变量 */
var speechTimer = null;
var speechSessionId = 0;
var autoVoiceToken = 0;
var currentSpeakingBtn = null;
var cachedSpeechVoices = [];
var currentAudioUrl = null;
var currentAudio = null;
var mediaRecorder = null;
var audioChunks = [];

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
    if (speechTimer) {
        clearInterval(speechTimer);
        speechTimer = null;
    }
    if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }
    if (currentSpeakingBtn) {
        currentSpeakingBtn.innerHTML = currentSpeakingBtn.getAttribute('data-label') || '朗读';
        currentSpeakingBtn = null;
    }
}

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

/* 使用 Web Speech API 朗读文本，支持中英混合 */
function speakText(btn, text) {
    if (!window.speechSynthesis) return;

    if (currentSpeakingBtn === btn && window.speechSynthesis.speaking) {
        stopSpeechPlayback();
        return;
    }

    stopSpeechPlayback();
    var sessionId = speechSessionId;

    var cleaned = sanitizeTextForSpeech(text);
    var parts = splitTextByLanguage(cleaned);
    if (!parts.some(function(p) { return isSpeakableFragment(p.text); })) {
        btn.innerHTML = btn.getAttribute('data-label') || '朗读';
        return;
    }
    var index = 0;
    currentSpeakingBtn = btn;
    if (!btn.getAttribute('data-label')) {
        btn.setAttribute('data-label', btn.innerHTML);
    }
    btn.innerHTML = '停止';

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
        var utterance = new SpeechSynthesisUtterance(part.text.trim());
        applyUtteranceVoice(utterance, part.lang);

        function onPartDone() {
            if (sessionId !== speechSessionId) return;
            speakPart();
        }
        utterance.onend = onPartDone;
        utterance.onerror = onPartDone;
        window.speechSynthesis.speak(utterance);
    }

    speakPart();

    speechTimer = setInterval(function() {
        if (sessionId !== speechSessionId) {
            clearInterval(speechTimer);
            speechTimer = null;
            return;
        }
        if (window.speechSynthesis.speaking) {
            if (window.speechSynthesis.paused) {
                window.speechSynthesis.resume();
            } else {
                window.speechSynthesis.pause();
                window.speechSynthesis.resume();
            }
        } else if (index >= parts.length) {
            clearInterval(speechTimer);
            speechTimer = null;
        }
    }, 5000);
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
    stopSpeechPlayback();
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
        var token = ++autoVoiceToken;
        stopSpeechPlayback();
        setTimeout(function() {
            if (token !== autoVoiceToken) return;
            var voiceBtn = div.querySelector('.voice-msg-btn');
            if (voiceBtn) speakText(voiceBtn, text);
        }, 300);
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
    stopSpeechPlayback();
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
            stopSpeechPlayback();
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
    
    initSpeechVoices();
    initVoiceInput();
    initVoiceControl();
    initVoiceButtons();

    window.addEventListener('beforeunload', endLearningSession);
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