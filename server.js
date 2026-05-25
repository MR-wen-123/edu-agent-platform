require('dotenv').config();
const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const mammoth = require('mammoth');
const { getKbProgress } = require('./lib/ocr-progress');
const { buildProcessingPlaceholder, processKbPdfAsync } = require('./lib/kb-pdf-process');
const {
    buildAgentChatSystemPrompt,
    buildCoopPolishSystemPrompt,
    isTeachingToolAgent,
    isVoiceInteractionAgent
} = require('./lib/agent-prompt');
const { isUndesiredReplyLanguage, buildChineseRewriteMessages } = require('./lib/reply-language');
const {
    validateQuestionImageFile,
    ocrQuestionImage,
    ocrQuestionImageFromUrl,
    buildVisionUserText,
    buildHistoryUserContent,
    safeUnlink,
    resolveImageMime,
    MAX_IMAGE_BYTES
} = require('./lib/question-image');
const {
    uploadQuestionImageToHost,
    validateHostedImageUrl,
    ensurePublicUploadDir
} = require('./lib/question-image-host');
const { answerQuestionWithVision } = require('./lib/vision-llm');
const { createLearningAnalytics } = require('./lib/learning-analytics');
const { createChatSessions } = require('./lib/chat-sessions');
const { createVoiceRecordings } = require('./lib/voice-recordings');
const {
    buildTemplateFromAgent,
    importTemplateFromPayload,
    templateFilename
} = require('./lib/agent-template');
const { createWeeklyReport } = require('./lib/weekly-report');
const { generateWeeklyReportPdf } = require('./lib/weekly-report-pdf');
const { ensureBundledFont, resolveChineseFont } = require('./lib/report-font');
const { createStudentPrivacy } = require('./lib/student-privacy');
const { hashPassword, verifyPassword, migrateUserPasswords } = require('./lib/password');
const userAdmin = require('./lib/user-admin');
const userProfile = require('./lib/user-profile');
const { assignAgentIcon } = require('./lib/agent-icon');

const kbPdfDeps = () => ({
    readJSON,
    writeJSON,
    knowledgeFile,
    getKbStoredPath
});

function startKbPdfJob(kbId) {
    setImmediate(() => {
        processKbPdfAsync(kbId, kbPdfDeps()).catch((err) => {
            console.error('后台 PDF 处理失败:', err.message);
        });
    });
}

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- 多模型配置映射 ----------
const modelConfig = {
    'DeepSeek-V2': {
        url: process.env.DEEPSEEK_API_URL,
        key: process.env.DEEPSEEK_API_KEY,
        model: process.env.DEEPSEEK_MODEL || 'deepseek-chat'
    },
    '豆包(角色版)': {
        url: process.env.DOUBAO_API_URL,
        key: process.env.DOUBAO_API_KEY,
        model: process.env.DOUBAO_MODEL || 'doubao-lite-32k'
    },
    '智谱GLM-4': {
        url: process.env.ZHIPU_API_URL,
        key: process.env.ZHIPU_API_KEY,
        model: process.env.ZHIPU_MODEL || 'glm-4'
    },
    '智谱GLM-4-Flash': {
        url: process.env.ZHIPU_API_URL,
        key: process.env.ZHIPU_API_KEY,
        model: process.env.ZHIPU_FLASH_MODEL || 'glm-4-flash-250414'
    },
    '智谱GLM-4V': {
        url: process.env.ZHIPU_API_URL,
        key: process.env.ZHIPU_API_KEY,
        model: process.env.ZHIPU_VISION_MODEL || 'glm-4.6v-flash'
    },
    '文心一言4.0': {
        url: process.env.WENXIN_API_URL,
        key: process.env.WENXIN_API_KEY,
        model: process.env.WENXIN_MODEL || 'ernie-4.0-8k'
    }
};

// 数据目录与文件
const dataDir = path.join(__dirname, 'data');
const agentsFile = path.join(dataDir, 'agents.json');
const knowledgeFile = path.join(dataDir, 'knowledge.json');
const usersFile = path.join(dataDir, 'users.json');
const kbFilesDir = path.join(dataDir, 'knowledge-files');
const uploadsDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(kbFilesDir)) fs.mkdirSync(kbFilesDir, { recursive: true });
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

function sanitizeStoredFilename(name) {
    const base = path.basename(name || 'file');
    return base.replace(/[^a-zA-Z0-9\u4e00-\u9fa5._-]/g, '_').slice(0, 120) || 'file';
}

function getKbStoredPath(kb) {
    if (!kb || !kb.sourceFile) return null;
    const stored = path.basename(kb.sourceFile);
    const fullPath = path.resolve(kbFilesDir, stored);
    const baseDir = path.resolve(kbFilesDir);
    const rel = path.relative(baseDir, fullPath);
    if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
    return fullPath;
}

function deleteKbStoredFile(kb) {
    const filePath = getKbStoredPath(kb);
    if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
}

function saveKbUploadedFile(kbId, tempPath, originalName) {
    const storedName = `${kbId}_${sanitizeStoredFilename(originalName)}`;
    const destPath = path.join(kbFilesDir, storedName);
    fs.copyFileSync(tempPath, destPath);
    return { storedName, storedPath: destPath };
}

function buildKbManualDownloadName(name) {
    const base = sanitizeStoredFilename(name || 'knowledge').replace(/\.txt$/i, '');
    return `${base}.txt`;
}

function saveKbManualTxtFile(kbId, name, content) {
    const downloadName = buildKbManualDownloadName(name);
    const storedName = `${kbId}_${sanitizeStoredFilename(downloadName)}`;
    const destPath = path.join(kbFilesDir, storedName);
    fs.writeFileSync(destPath, content, 'utf8');
    return { storedName, storedPath: destPath, downloadName };
}

function resolveKbSourceType(kb) {
    if (kb.sourceType === 'manual' || kb.sourceType === 'upload') return kb.sourceType;
    if (kb.sourceFile) return 'upload';
    return 'manual';
}

function enrichKbRecord(kb, linkedAgents) {
    const sourceType = resolveKbSourceType(kb);
    return {
        ...kb,
        sourceType,
        linkedAgents: linkedAgents || [],
        hasSourceFile: !!kb.sourceFile
    };
}

function writeKbManualTxtFromRecord(kb) {
    if (resolveKbSourceType(kb) !== 'manual') return;
    const filePath = getKbStoredPath(kb);
    if (!filePath) return;
    fs.writeFileSync(filePath, kb.fullContent || '', 'utf8');
}

const KB_ALLOWED_EXT = ['.txt', '.md', '.csv', '.pdf', '.docx'];
const MIME_TO_EXT = {
    'text/plain': '.txt',
    'text/markdown': '.md',
    'text/csv': '.csv',
    'application/pdf': '.pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx'
};

function resolveUploadOriginalName(req) {
    let name = '';
    if (req.body && req.body.filename) {
        const raw = String(req.body.filename);
        try {
            name = decodeURIComponent(raw);
        } catch (e) {
            name = raw;
        }
    }
    if (!name && req.file) {
        name = req.file.originalname || '';
        try {
            const utf8 = Buffer.from(name, 'latin1').toString('utf8');
            if (utf8 && !utf8.includes('\uFFFD')) name = utf8;
        } catch (e) { /* keep original */ }
    }
    return (name || 'uploaded-file.txt').trim();
}

function resolveUploadExtension(originalName, file) {
    let ext = path.extname(originalName).toLowerCase();
    if (KB_ALLOWED_EXT.includes(ext)) return ext;
    if (file && file.mimetype && MIME_TO_EXT[file.mimetype]) {
        return MIME_TO_EXT[file.mimetype];
    }
    return ext;
}

function readJSON(filePath, defaultData) {
    try {
        if (!fs.existsSync(filePath)) return defaultData;
        const content = fs.readFileSync(filePath, 'utf8');
        if (!content.trim()) return defaultData;
        return JSON.parse(content);
    } catch (err) {
        console.error(`读取 ${filePath} 失败:`, err.message);
        return defaultData;
    }
}
function writeJSON(filePath, data) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

const learningAnalytics = createLearningAnalytics({ readJSON, writeJSON, dataDir });
const chatSessions = createChatSessions({ readJSON, writeJSON, dataDir, path, fs });
const voiceRecordings = createVoiceRecordings({ dataDir, fs });
const studentPrivacy = createStudentPrivacy({ readJSON, writeJSON, dataDir });
const weeklyReport = createWeeklyReport({ learningAnalytics, chatSessions });
const learningEventsFile = path.join(dataDir, 'learning-events.json');
const chatSessionsFile = path.join(dataDir, 'chat-sessions.json');
if (!fs.existsSync(learningEventsFile)) writeJSON(learningEventsFile, { events: [] });
if (!fs.existsSync(chatSessionsFile)) writeJSON(chatSessionsFile, { sessions: {} });

const defaultAgents = [
    { id: "1", name: "文言文阅读助教", systemPrompt: "你是精通高中文言文的老师，擅长逐句翻译、文化常识解析。", sceneCat: "学科导师/学伴", baseModel: "DeepSeek-V2", knowledgeIds: [], workflow: "标准问答流", enableCoop: false, coopModel: "", welcomeMsg: "师者，所以传道受业解惑也，有何疑难？" },
    { id: "2", name: "孔子对话·教育家", systemPrompt: "扮演孔子，语气儒雅，引用论语解惑。", sceneCat: "模拟仿真角色", baseModel: "豆包(角色版)", knowledgeIds: [], workflow: "角色扮演流", enableCoop: true, coopModel: "智谱(逻辑校验)", welcomeMsg: "有何疑惑？" },
    { id: "3", name: "英语口语陪练", systemPrompt: "你是一名耐心口语教练，纠正发音和语法，模拟真实对话场景。", sceneCat: "学科导师/学伴", baseModel: "文心一言4.0", knowledgeIds: [], workflow: "反思教学流", enableCoop: false, coopModel: "", welcomeMsg: "Hi! Let's practice English." }
];
const defaultKnowledge = [];
const defaultUsers = [
    { id: '1', username: 'teacher', password: '123456', role: 'teacher', createdAt: new Date().toISOString() },
    { id: '2', username: 'student', password: '123456', role: 'student', createdAt: new Date().toISOString() },
    { id: '3', username: 'admin', password: 'admin123', role: 'teacher', createdAt: new Date().toISOString() }
];

if (!fs.existsSync(agentsFile)) writeJSON(agentsFile, defaultAgents);
if (!fs.existsSync(knowledgeFile)) writeJSON(knowledgeFile, defaultKnowledge);
if (!fs.existsSync(usersFile)) writeJSON(usersFile, defaultUsers);

(function migrateStoredPasswords() {
    const users = readJSON(usersFile, defaultUsers);
    const { users: migrated, changed } = migrateUserPasswords(users);
    if (changed) {
        writeJSON(usersFile, migrated);
        console.log('[auth] 已将用户密码迁移为 bcrypt 哈希存储');
    }
})();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
    if (
        req.path.startsWith('/api') &&
        !req.path.endsWith('/download') &&
        req.path !== '/api/chat/stream' &&
        !req.path.startsWith('/api/chat/voice/') &&
        !req.path.endsWith('.pdf') &&
        !req.path.endsWith('/export-template')
    ) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    next();
});

const upload = multer({
    dest: uploadsDir,
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

const questionImageUpload = multer({
    dest: uploadsDir,
    limits: { fileSize: MAX_IMAGE_BYTES },
    fileFilter: (req, file, cb) => {
        if (resolveImageMime(file)) {
            cb(null, true);
        } else {
            cb(new Error('仅支持 JPG、PNG、WEBP、GIF 格式图片'));
        }
    }
});

const VOICE_RECORDING_MAX = parseInt(process.env.VOICE_RECORDING_MAX_BYTES || String(5 * 1024 * 1024), 10);
const voiceAudioUpload = multer({
    dest: uploadsDir,
    limits: { fileSize: VOICE_RECORDING_MAX },
    fileFilter: (req, file, cb) => {
        const ok =
            /^audio\//i.test(file.mimetype || '') ||
            /\.(webm|ogg|wav|mp3|m4a)$/i.test(file.originalname || '');
        if (ok) cb(null, true);
        else cb(new Error('仅支持音频录音文件'));
    }
});

const templateUpload = multer({
    dest: uploadsDir,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const ok =
            file.mimetype === 'application/json' ||
            /\.json$/i.test(file.originalname || '');
        if (ok) cb(null, true);
        else cb(new Error('请上传 .json 格式的智能体模板文件'));
    }
});

// ---------- 用户认证 API ----------
function getUsers() {
    return readJSON(usersFile, defaultUsers);
}

function saveUsers(users) {
    writeJSON(usersFile, users);
}

const USERNAME_RE = /^[\w\u4e00-\u9fa5]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegistrationInput(body) {
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';

    if (!username) {
        return { ok: false, message: '请输入用户名' };
    }
    if (username.length < 3 || username.length > 20) {
        return { ok: false, message: '用户名长度必须在3-20字符之间' };
    }
    if (!USERNAME_RE.test(username)) {
        return { ok: false, message: '用户名仅支持中文、字母、数字和下划线' };
    }
    if (!password) {
        return { ok: false, message: '请输入密码' };
    }
    if (password.length < 6) {
        return { ok: false, message: '密码长度至少6位' };
    }
    if (password.length > 32) {
        return { ok: false, message: '密码长度不能超过32位' };
    }
    if (!confirmPassword) {
        return { ok: false, message: '请再次输入密码' };
    }
    if (password !== confirmPassword) {
        return { ok: false, message: '两次输入的密码不一致' };
    }
    if (email && !EMAIL_RE.test(email)) {
        return { ok: false, message: '邮箱格式不正确' };
    }

    return { ok: true, username, password, email };
}

function findUserByUsername(users, username) {
    const normalized = username.toLowerCase();
    return users.find(u => u.username.toLowerCase() === normalized);
}

// 检查用户名是否可用（注册页实时校验）
app.get('/api/register/check-username', (req, res) => {
    const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
    if (!username) {
        return res.json({ available: false, message: '请输入用户名' });
    }
    if (username.length < 3 || username.length > 20) {
        return res.json({ available: false, message: '用户名长度必须在3-20字符之间' });
    }
    if (!USERNAME_RE.test(username)) {
        return res.json({ available: false, message: '用户名仅支持中文、字母、数字和下划线' });
    }
    const users = getUsers();
    const taken = findUserByUsername(users, username);
    if (taken) {
        return res.json({ available: false, message: '用户名已被占用' });
    }
    res.json({ available: true, message: '用户名可用' });
});

// 学生注册 API
app.post('/api/register', (req, res) => {
    const validation = validateRegistrationInput(req.body);
    if (!validation.ok) {
        return res.json({ success: false, message: validation.message });
    }

    const { username, password, email } = validation;
    const users = getUsers();

    if (findUserByUsername(users, username)) {
        return res.json({ success: false, message: '用户名已存在，请选择其他用户名' });
    }

    const newUserId = Date.now().toString();
    const newUser = {
        id: newUserId,
        username,
        password: hashPassword(password),
        role: 'student',
        email: email || '',
        disabled: true,
        createdAt: new Date().toISOString()
    };

    users.push(newUser);
    saveUsers(users);

    res.json({
        success: true,
        message: '注册成功，账号默认未启用，请联系任课教师开通后再登录',
        userId: newUserId,
        username,
        role: 'student'
    });
});

function verifyToken(req, res, next) {
    const token = req.headers.authorization;
    if (!token) {
        return res.status(401).json({ success: false, message: '未登录，请先登录' });
    }
    
    const userId = token.split('-')[2];
    const users = getUsers();
    const user = users.find(u => u.id === userId);
    
    if (!user) {
        return res.status(401).json({ success: false, message: '登录失效，请重新登录' });
    }
    if (user.role === 'student' && userAdmin.isStudentDisabled(user)) {
        return res.status(403).json({ success: false, message: '账号已被禁用，请联系任课教师' });
    }

    req.user = user;
    next();
}

app.post('/api/login', (req, res) => {
    const { username, password, role } = req.body;
    if (!username || !password) {
        return res.json({ success: false, message: '请输入用户名和密码' });
    }

    const users = getUsers();
    const user = users.find((u) => u.username === username && u.role === role);

    if (user && verifyPassword(password, user.password)) {
        if (user.role === 'student' && userAdmin.isStudentDisabled(user)) {
            return res.json({ success: false, message: '账号已被禁用，请联系任课教师' });
        }
        if (user.role === 'student') {
            learningAnalytics.logLogin(user);
        }
        res.json({
            success: true,
            userId: user.id,
            username: user.username,
            role: user.role,
            token: `token-${Date.now()}-${user.id}`
        });
    } else {
        res.json({
            success: false,
            message: '用户名、密码或身份类型错误'
        });
    }
});

app.get('/api/logout', (req, res) => {
    res.json({ success: true, message: '登出成功' });
});

app.get('/api/privacy/status', (req, res) => {
    res.json(studentPrivacy.getPrivacyStatus());
});

app.get('/api/user', (req, res) => {
    const token = req.headers.authorization;
    if (token) {
        const users = getUsers();
        const userId = token.split('-')[2];
        const user = users.find(u => u.id === userId);
        if (user) {
            res.json({ success: true, user: userProfile.sanitizeProfile(user) });
            return;
        }
    }
    res.json({ success: false, message: '未登录' });
});

app.get('/api/profile', verifyToken, (req, res) => {
    res.json({ success: true, profile: userProfile.sanitizeProfile(req.user) });
});

app.patch('/api/profile', verifyToken, (req, res) => {
    const users = getUsers();
    const result = userProfile.updateOwnProfile(users, req.user.id, req.body || {});
    if (!result.ok) {
        return res.status(result.status || 400).json({ success: false, message: result.message });
    }
    saveUsers(users);
    res.json({ success: true, message: '个人资料已更新', profile: result.user });
});

// ---------- 智能体 API ----------
app.get('/api/agents', verifyToken, (req, res) => {
    try { res.json(readJSON(agentsFile, defaultAgents)); }
    catch (err) { res.status(500).json({ error: err.message }); }
});
app.get('/api/agent-icons', verifyToken, (req, res) => {
    try {
        const agents = readJSON(agentsFile, defaultAgents);
        const icons = readAgentIcons();
        let changed = false;
        agents.forEach((a) => {
            if (!a.id || icons[a.id]) return;
            icons[a.id] = assignAgentIcon(a).slice(0, 8);
            changed = true;
        });
        if (changed) writeAgentIcons(icons);
        res.json(icons);
    } catch (err) { res.json({}); }
});
app.post('/api/agents', verifyToken, (req, res) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以创建智能体' });
    }
    try {
        let agents = readJSON(agentsFile, defaultAgents);
        const newAgent = { ...req.body, id: Date.now().toString() };
        agents.push(newAgent);
        writeJSON(agentsFile, agents);

        const icons = readAgentIcons();
        const customIcon = req.body && req.body.icon ? String(req.body.icon).trim() : '';
        icons[newAgent.id] = (customIcon || assignAgentIcon(newAgent)).slice(0, 8);
        writeAgentIcons(icons);

        res.status(201).json({ ...newAgent, icon: icons[newAgent.id] });
    } catch (err) { res.status(500).json({ error: err.message }); }
});
app.put('/api/agents/:id', verifyToken, (req, res) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以修改智能体' });
    }
    try {
        let agents = readJSON(agentsFile, defaultAgents);
        const idx = agents.findIndex(a => a.id === req.params.id);
        if (idx === -1) return res.status(404).json({ error: '未找到' });
        agents[idx] = { ...agents[idx], ...req.body, id: req.params.id };
        writeJSON(agentsFile, agents);
        res.json(agents[idx]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});
app.delete('/api/agents/:id', verifyToken, (req, res) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以删除智能体' });
    }
    try {
        let agents = readJSON(agentsFile, defaultAgents);
        agents = agents.filter(a => a.id !== req.params.id);
        writeJSON(agentsFile, agents);
        const icons = readAgentIcons();
        if (icons[req.params.id]) {
            delete icons[req.params.id];
            writeAgentIcons(icons);
        }
        res.status(204).send();
    } catch (err) { res.status(500).json({ error: err.message }); }
});

function readAgentIcons() {
    const iconsFile = path.join(dataDir, 'agent-icons.json');
    try {
        if (!fs.existsSync(iconsFile)) return {};
        return JSON.parse(fs.readFileSync(iconsFile, 'utf-8'));
    } catch {
        return {};
    }
}

function writeAgentIcons(icons) {
    const iconsFile = path.join(dataDir, 'agent-icons.json');
    fs.writeFileSync(iconsFile, JSON.stringify(icons, null, 2), 'utf-8');
}

app.get('/api/agents/:id/export-template', verifyToken, (req, res) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以导出智能体模板' });
    }
    try {
        const agents = readJSON(agentsFile, defaultAgents);
        const agent = agents.find((a) => a.id === req.params.id);
        if (!agent) return res.status(404).json({ error: '智能体不存在' });

        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        const icons = readAgentIcons();
        const template = buildTemplateFromAgent(agent, {
            icon: icons[agent.id] || '',
            knowledgeList: knowledge,
            exportedBy: req.user.username
        });

        const filename = templateFilename(template);
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader(
            'Content-Disposition',
            `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`
        );
        res.send(JSON.stringify(template, null, 2));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/agents/import-template', verifyToken, (req, res, next) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以导入智能体模板' });
    }
    if (req.is('multipart/form-data')) {
        return templateUpload.single('file')(req, res, (err) => {
            if (err) return res.status(400).json({ error: err.message || '模板文件上传失败' });
            next();
        });
    }
    next();
}, (req, res) => {
    let tempPath = null;
    try {
        let templateBody = req.body;
        if (req.file) {
            tempPath = req.file.path;
            const raw = fs.readFileSync(req.file.path, 'utf8');
            templateBody = JSON.parse(raw);
        } else if (templateBody && templateBody.template) {
            templateBody = templateBody.template;
        }

        const agents = readJSON(agentsFile, defaultAgents);
        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        const result = importTemplateFromPayload(templateBody, agents, knowledge);

        agents.push(result.agent);
        writeJSON(agentsFile, agents);

        const icons = readAgentIcons();
        const importedIcon = result.icon ? String(result.icon).trim() : '';
        icons[result.agent.id] = (importedIcon || assignAgentIcon(result.agent)).slice(0, 8);
        writeAgentIcons(icons);
        result.icon = icons[result.agent.id];

        res.status(201).json({
            success: true,
            message: '智能体模板导入成功',
            agent: result.agent,
            knowledgeLinked: result.knowledgeLinked,
            knowledgeMissing: result.knowledgeMissing,
            templateName: result.templateName
        });
    } catch (err) {
        res.status(400).json({ error: err.message || '模板导入失败' });
    } finally {
        if (tempPath) safeUnlink(tempPath);
    }
});

// ---------- 知识库 API ----------
app.get('/api/knowledge', verifyToken, (req, res) => {
    try {
        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        const agents = readJSON(agentsFile, defaultAgents);
        const result = knowledge.map(kb => {
            const linkedAgents = agents.filter(a => a.knowledgeIds && a.knowledgeIds.includes(kb.id))
                .map(a => ({ id: a.id, name: a.name }));
            return enrichKbRecord(kb, linkedAgents);
        });
        res.json(result);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/knowledge/:id/download', verifyToken, (req, res) => {
    try {
        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        const kb = knowledge.find(k => k.id === req.params.id);
        if (!kb) return res.status(404).json({ error: '知识库不存在' });
        if (!kb.sourceFile) {
            return res.status(404).json({ error: '该知识库没有可下载的文件' });
        }
        const filePath = getKbStoredPath(kb);
        if (!filePath || !fs.existsSync(filePath)) {
            return res.status(404).json({ error: '文件不存在或已被删除' });
        }
        const downloadName = kb.originalFileName || kb.name || path.basename(filePath);
        res.download(filePath, downloadName);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/knowledge/:id/process-status', verifyToken, (req, res) => {
    try {
        const progress = getKbProgress(req.params.id);
        if (progress) return res.json(progress);

        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        const kb = knowledge.find(k => k.id === req.params.id);
        if (!kb) return res.status(404).json({ error: '知识库不存在' });
        if (kb.processStatus === 'processing') {
            return res.json({
                status: 'processing',
                percent: 0,
                message: '任务排队中，请稍候…'
            });
        }
        res.json({ status: 'idle', percent: 100, message: '当前无进行中的处理任务' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/knowledge/:id', verifyToken, (req, res) => {
    try {
        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        const kb = knowledge.find(k => k.id === req.params.id);
        if (!kb) return res.status(404).json({ error: '知识库不存在' });
        const agents = readJSON(agentsFile, defaultAgents);
        const linkedAgents = agents.filter(a => a.knowledgeIds && a.knowledgeIds.includes(kb.id))
            .map(a => ({ id: a.id, name: a.name }));
        res.json(enrichKbRecord(kb, linkedAgents));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/knowledge/upload', verifyToken, (req, res, next) => {
    upload.single('file')(req, res, (err) => {
        if (err) {
            const msg = err.code === 'LIMIT_FILE_SIZE'
                ? '文件大小不能超过 50MB'
                : (err.message || '文件上传失败');
            return res.status(400).json({ error: msg });
        }
        next();
    });
}, async (req, res) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以上传知识库' });
    }
    let tempPath = null;
    let storedPath = null;
    try {
        if (!req.file) return res.status(400).json({ error: '请上传文件' });
        tempPath = req.file.path;

        let originalName = resolveUploadOriginalName(req);
        let ext = resolveUploadExtension(originalName, req.file);

        if (ext === '.doc') {
            fs.unlinkSync(tempPath);
            return res.status(400).json({
                error: '不支持旧版 .doc 格式，请在 Word 中另存为 .docx 后重新上传，或使用「手动创建」'
            });
        }
        if (!KB_ALLOWED_EXT.includes(ext)) {
            fs.unlinkSync(tempPath);
            return res.status(400).json({
                error: `不支持的文件格式「${ext || '未知'}」，仅支持 .txt, .md, .csv, .pdf, .docx`
            });
        }
        if (!path.extname(originalName)) {
            originalName += ext;
        }

        console.log(`开始处理文件: ${originalName}, 扩展名: ${ext}, 路径: ${tempPath}`);

        const kbId = Date.now().toString();
        const saved = saveKbUploadedFile(kbId, tempPath, originalName);
        const storedName = saved.storedName;
        storedPath = saved.storedPath;
        fs.unlinkSync(tempPath);
        tempPath = null;

        if (ext === '.pdf') {
            const processingKb = {
                id: kbId,
                name: originalName,
                contentPreview: '正在处理 PDF…',
                fullContent: buildProcessingPlaceholder(originalName),
                charCount: 0,
                wordCount: 0,
                fileType: 'PDF',
                sourceFile: storedName,
                originalFileName: originalName,
                sourceType: 'upload',
                processStatus: 'processing',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                createdBy: req.user.username
            };
            const knowledge = readJSON(knowledgeFile, defaultKnowledge);
            knowledge.push(processingKb);
            writeJSON(knowledgeFile, knowledge);

            console.log('PDF 已保存，开始后台 OCR:', originalName);
            startKbPdfJob(kbId);

            return res.status(202).json({
                id: kbId,
                status: 'processing',
                polling: true,
                name: originalName,
                hasSourceFile: true
            });
        }

        let content = '';
        let fileType = ext.replace('.', '').toUpperCase();

        try {
            if (ext === '.docx') {
                const result = await mammoth.extractRawText({ path: storedPath });
                content = (result.value || '').trim();
                fileType = 'DOCX';
            } else {
                content = fs.readFileSync(storedPath, 'utf8').trim();
                if (!content) {
                    content = fs.readFileSync(storedPath, 'latin1').trim();
                }
            }
        } catch (parseErr) {
            console.error('文件解析错误:', parseErr.message);
            content = `[系统提示] 文件「${originalName}」已保存。自动解析失败：${parseErr.message}。请下载原始文件查看，或用手动创建粘贴文本。`;
        }

        if (!content || !/\S/.test(content)) {
            content = `[系统提示] 文件「${originalName}」已保存，但未能提取到可读文本。请下载原文件或手动创建粘贴文本。`;
        }

        const preview = content.substring(0, 200) + (content.length > 200 ? '...' : '');
        const charCount = content.length;
        const wordCount = content.replace(/\s+/g, '').length;

        const newKb = {
            id: kbId,
            name: originalName,
            contentPreview: preview,
            fullContent: content,
            charCount: charCount,
            wordCount: wordCount,
            fileType: fileType,
            sourceFile: storedName,
            originalFileName: originalName,
            sourceType: 'upload',
            processStatus: 'ready',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            createdBy: req.user.username
        };
        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        knowledge.push(newKb);
        writeJSON(knowledgeFile, knowledge);
        res.status(201).json(enrichKbRecord(newKb, []));
    } catch (err) {
        console.error('文件上传错误:', err.message);
        if (tempPath && fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
        if (storedPath && fs.existsSync(storedPath)) fs.unlinkSync(storedPath);
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/knowledge/create', verifyToken, (req, res) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以创建知识库' });
    }
    try {
        const { name, content } = req.body;
        if (!name || !content) return res.status(400).json({ error: '请填写名称和内容' });
        const preview = content.substring(0, 200) + (content.length > 200 ? '...' : '');
        const charCount = content.length;
        const wordCount = content.replace(/\s+/g, '').length;
        const kbId = Date.now().toString();
        const saved = saveKbManualTxtFile(kbId, name, content);
        const newKb = {
            id: kbId,
            name: name,
            contentPreview: preview,
            fullContent: content,
            charCount: charCount,
            wordCount: wordCount,
            fileType: 'TXT',
            sourceType: 'manual',
            sourceFile: saved.storedName,
            originalFileName: saved.downloadName,
            processStatus: 'ready',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            createdBy: req.user.username
        };
        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        knowledge.push(newKb);
        writeJSON(knowledgeFile, knowledge);
        res.status(201).json(enrichKbRecord(newKb, []));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/knowledge/:id', verifyToken, (req, res) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以修改知识库' });
    }
    try {
        let knowledge = readJSON(knowledgeFile, defaultKnowledge);
        const idx = knowledge.findIndex(k => k.id === req.params.id);
        if (idx === -1) return res.status(404).json({ error: '知识库不存在' });
        const { name, content } = req.body;
        if (name) knowledge[idx].name = name;
        if (content) {
            knowledge[idx].fullContent = content;
            knowledge[idx].contentPreview = content.substring(0, 200) + (content.length > 200 ? '...' : '');
            knowledge[idx].charCount = content.length;
            knowledge[idx].wordCount = content.replace(/\s+/g, '').length;
        }
        if (resolveKbSourceType(knowledge[idx]) === 'manual') {
            if (!knowledge[idx].sourceFile && knowledge[idx].fullContent) {
                const saved = saveKbManualTxtFile(
                    knowledge[idx].id,
                    knowledge[idx].name,
                    knowledge[idx].fullContent
                );
                knowledge[idx].sourceFile = saved.storedName;
                knowledge[idx].originalFileName = saved.downloadName;
                knowledge[idx].sourceType = 'manual';
            } else if (knowledge[idx].sourceFile) {
                if (name) {
                    knowledge[idx].originalFileName = buildKbManualDownloadName(name);
                }
                writeKbManualTxtFromRecord(knowledge[idx]);
            }
        }
        knowledge[idx].updatedAt = new Date().toISOString();
        writeJSON(knowledgeFile, knowledge);
        res.json(enrichKbRecord(knowledge[idx], []));
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/knowledge/:id/reextract', verifyToken, async (req, res) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以重新提取' });
    }
    try {
        let knowledge = readJSON(knowledgeFile, defaultKnowledge);
        const idx = knowledge.findIndex(k => k.id === req.params.id);
        if (idx === -1) return res.status(404).json({ error: '知识库不存在' });

        const kb = knowledge[idx];
        const filePath = getKbStoredPath(kb);
        if (!filePath || !fs.existsSync(filePath)) {
            return res.status(400).json({ error: '找不到原始文件，请重新上传' });
        }
        const ext = path.extname(kb.originalFileName || kb.name || '').toLowerCase();
        if (ext !== '.pdf') {
            return res.status(400).json({ error: '仅支持对 PDF 重新提取文字' });
        }

        const existing = getKbProgress(req.params.id);
        if (existing && existing.status === 'processing') {
            return res.status(409).json({ error: '该文件正在识别中，请稍候' });
        }

        console.log('重新提取 PDF 文字（后台）:', kb.name);
        knowledge[idx] = {
            ...kb,
            fullContent: buildProcessingPlaceholder(kb.originalFileName || kb.name),
            contentPreview: '正在重新识别 PDF…',
            processStatus: 'processing',
            updatedAt: new Date().toISOString()
        };
        writeJSON(knowledgeFile, knowledge);

        startKbPdfJob(req.params.id);

        res.status(202).json({
            id: req.params.id,
            status: 'processing',
            polling: true,
            name: kb.name
        });
    } catch (err) {
        console.error('重新提取失败:', err.message);
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/knowledge/:id', verifyToken, (req, res) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以删除知识库' });
    }
    try {
        let knowledge = readJSON(knowledgeFile, defaultKnowledge);
        const kb = knowledge.find(k => k.id === req.params.id);
        if (!kb) return res.status(404).json({ error: '知识库不存在' });
        const agents = readJSON(agentsFile, defaultAgents);
        const linkedAgents = agents.filter(a => a.knowledgeIds && a.knowledgeIds.includes(req.params.id));
        if (linkedAgents.length > 0) {
            linkedAgents.forEach(a => {
                a.knowledgeIds = a.knowledgeIds.filter(id => id !== req.params.id);
            });
            writeJSON(agentsFile, agents);
        }
        deleteKbStoredFile(kb);
        knowledge = knowledge.filter(k => k.id !== req.params.id);
        writeJSON(knowledgeFile, knowledge);
        res.json({ success: true, message: '删除成功' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

function studentPrivacyOpts(req) {
    if (!req.user || req.user.role !== 'student') return null;
    return { role: 'student', username: req.user.username };
}

async function recordStudentChatMetrics(req, agent, metrics) {
    if (!req.user || req.user.role !== 'student') return;
    learningAnalytics.logChatExchange(req.user, agent, metrics);
    await studentPrivacy.recordFederatedGradient({
        userId: req.user.id,
        agentId: agent?.id,
        metrics
    });
}

async function callLLM(messages, modelKey, privacyOpts) {
    const config = modelConfig[modelKey];
    if (!config || !config.url || !config.key) {
        throw new Error(`模型 ${modelKey} 未配置 API 密钥，请检查环境变量`);
    }

    const outbound = studentPrivacy.prepareOutboundMessages(messages, privacyOpts);

    try {
        const response = await axios.post(config.url, {
            model: config.model,
            messages: outbound,
            temperature: 0.7,
            max_tokens: 1024,
            stream: false
        }, {
            headers: { 'Authorization': `Bearer ${config.key}`, 'Content-Type': 'application/json' },
            timeout: 30000
        });
        
        if (modelKey === '文心一言4.0') {
            return response.data.result || response.data.choices?.[0]?.message?.content || JSON.stringify(response.data);
        }
        
        return response.data.choices[0].message.content;
    } catch (error) {
        console.error(`模型 ${modelKey} 调用失败:`, error.message);
        throw error;
    }
}

/** 去掉回复中的问候语、润色说明等元话语前缀，只保留正文 */
function cleanAssistantReply(text) {
    if (!text || typeof text !== 'string') return '';
    let reply = text.trim();

    const colonLead = reply.match(/^[\s\S]{0,220}?[：:]\s*/);
    if (colonLead && /润色|以下是|如下为|修改后的|优化后的|更加流畅|鼓励性|保留了核心|当然|好的[!！]|没问题/i.test(colonLead[0])) {
        reply = reply.slice(colonLead[0].length).trim();
    }

    const stripOnce = () => {
        const before = reply;
        const patterns = [
            /^您好，我是[\s\S]*?请问有什么可以帮助您[?？]?\s*/i,
            /^你好，我是[\s\S]*?请问有什么可以帮助您[?？]?\s*/i,
            /^欢迎使用[\s\S]*?请开始您的提问\s*/i,
            /^请问有什么可以帮助您[?？]?\s*/i,
            /^你好，我是[\s\S]*?\n+/i,
            /^您好，我是[\s\S]*?\n+/i,
            /^当然[!！]?[，,\s]*/,
            /^好的[!！]?[，,\s]*/,
            /^没问题[!！]?[，,\s]*/,
            /^OK[!！]?[，,\s]*/i,
            /^以下是[\s\S]{0,100}?[：:]\s*/,
            /^如下[是为][\s\S]{0,100}?[：:]\s*/,
            /^经过润色[，,][\s\S]{0,80}?[：:]\s*/,
            /^润色后的?(?:回复|内容|版本|回答)[：:]\s*/i,
            /^[^。\n]{0,80}?(?:润色后的?回复|润色后|修改后的?回复|优化后的?回复)[^：:\n]{0,80}[：:]\s*/i,
            /^[^。\n]{0,40}?使其更加[\s\S]{0,60}?[：:]\s*/,
            /^[^。\n]{0,40}?同时保留了核心信息[：:]\s*/i
        ];
        patterns.forEach((p) => {
            reply = reply.replace(p, '');
        });
        reply = reply.trim();
        return reply !== before;
    };

    let guard = 0;
    while (stripOnce() && guard < 8) guard++;

    reply = reply.replace(/^(\s*\n)+/, '').trim();
    return reply || '请继续您的问题。';
}

async function finalizeAssistantReply(reply, agent, modelKey, privacyOpts) {
    let out = cleanAssistantReply(reply);
    if (isVoiceInteractionAgent(agent) || !isUndesiredReplyLanguage(out)) {
        return out;
    }
    try {
        const rewritten = await callLLM(
            buildChineseRewriteMessages(out),
            modelKey,
            privacyOpts
        );
        out = cleanAssistantReply(rewritten);
    } catch (err) {
        console.warn('[reply-language] 非中文回复纠正失败:', err.message);
    }
    return out;
}

function getAgentKnowledgeText(agent) {
    if (!agent.knowledgeIds || !agent.knowledgeIds.length) return '';
    const allKb = readJSON(knowledgeFile, defaultKnowledge);
    const relatedKb = allKb.filter((kb) => agent.knowledgeIds.includes(kb.id));
    if (!relatedKb.length) return '';
    const MAX_KB_CHARS = 8000;
    let totalChars = 0;
    const kbParts = [];
    for (const kb of relatedKb) {
        const content = kb.fullContent || kb.contentPreview || '';
        const remaining = MAX_KB_CHARS - totalChars;
        if (remaining <= 0) break;
        const truncated = content.substring(0, remaining);
        const suffix = content.length > remaining ? '\n...(内容过长已截断)' : '';
        kbParts.push(`【知识库：${kb.name}】\n${truncated}${suffix}`);
        totalChars += content.length;
    }
    return kbParts.join('\n\n');
}

function getZhipuApiConfig() {
    return {
        url: process.env.ZHIPU_API_URL,
        key: process.env.ZHIPU_API_KEY
    };
}

/** 教学辅助工具：题目图片视觉理解（默认 glm-4.6v-flash） */
function getVisionModelConfig() {
    const presetKey = process.env.QUESTION_VISION_MODEL_KEY;
    if (presetKey && modelConfig[presetKey]) {
        return modelConfig[presetKey];
    }
    const zhipu = getZhipuApiConfig();
    return {
        url: zhipu.url,
        key: zhipu.key,
        model: process.env.ZHIPU_VISION_MODEL || 'glm-4.6v-flash'
    };
}

/** 可选第二视觉模型；默认不启用（视觉固定 glm-4.6v-flash，文本固定 glm-4-flash-250414） */
function getVisionModelFallbackConfig() {
    const fallbackModel = process.env.ZHIPU_VISION_FALLBACK_MODEL;
    if (!fallbackModel) return null;
    const zhipu = getZhipuApiConfig();
    if (!zhipu.url || !zhipu.key) return null;
    const primary = getVisionModelConfig();
    if (primary && primary.model === fallbackModel) return null;
    return { url: zhipu.url, key: zhipu.key, model: fallbackModel };
}

function getQuestionTextModelConfig() {
    const key = getQuestionTextModelKey();
    return modelConfig[key];
}

function getQuestionTextModelKey() {
    const key = process.env.QUESTION_TEXT_MODEL_KEY || '智谱GLM-4-Flash';
    const cfg = modelConfig[key];
    if (cfg && cfg.url && cfg.key) return key;
    return '智谱GLM-4-Flash';
}

app.get('/api/chat/sessions', verifyToken, (req, res) => {
    try {
        const list = chatSessions.listSessionsForUser(req.user.id);
        res.json({ sessions: list });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/chat/sessions/:agentId', verifyToken, (req, res) => {
    try {
        const session = chatSessions.getSession(req.user.id, req.params.agentId);
        if (!session) {
            return res.json({ messages: [], display: [], updatedAt: null });
        }
        res.json(session);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/chat/sessions/:agentId', verifyToken, (req, res) => {
    try {
        const { messages, display } = req.body || {};
        if (!Array.isArray(messages)) {
            return res.status(400).json({ error: 'messages 须为数组' });
        }
        const saved = chatSessions.saveSession(req.user.id, req.params.agentId, {
            messages,
            display: display || []
        });
        res.json({ success: true, updatedAt: saved.updatedAt });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/chat/sessions/:agentId', verifyToken, (req, res) => {
    try {
        voiceRecordings.deleteRecordingsForAgent(req.user.id, req.params.agentId);
        chatSessions.clearSession(req.user.id, req.params.agentId);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/chat/voice-upload', verifyToken, (req, res, next) => {
    voiceAudioUpload.single('audio')(req, res, (err) => {
        if (err) {
            return res.status(400).json({ error: err.message || '录音上传失败' });
        }
        next();
    });
}, (req, res) => {
    const file = req.file;
    const agentId = (req.body && req.body.agentId) || '';
    try {
        if (!file) {
            return res.status(400).json({ error: '请上传录音文件' });
        }
        const buffer = fs.readFileSync(file.path);
        const saved = voiceRecordings.saveRecording(
            req.user.id,
            agentId,
            buffer,
            file.mimetype
        );
        res.json({
            success: true,
            recordingId: saved.recordingId,
            audioUrl: `/api/chat/voice/${saved.recordingId}`
        });
    } catch (err) {
        res.status(400).json({ error: err.message || '保存录音失败' });
    } finally {
        safeUnlink(file && file.path);
    }
});

app.get('/api/chat/voice/:recordingId', verifyToken, (req, res) => {
    try {
        const recordingId = voiceRecordings.safeId(req.params.recordingId);
        const found = voiceRecordings.getRecordingFilePath(req.user.id, recordingId);
        if (!found) {
            return res.status(404).json({ error: '录音不存在' });
        }
        res.setHeader('Content-Type', found.meta.mimeType || 'audio/webm');
        res.setHeader('Cache-Control', 'private, max-age=86400');
        res.sendFile(found.filePath);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/chat', verifyToken, async (req, res) => {
    const { agentId, messages, analyzeSpeech, speechLang } = req.body;
    if (!agentId || !messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: '缺少参数或消息格式错误' });
    }
    const agents = readJSON(agentsFile, defaultAgents);
    const agent = agents.find(a => a.id === agentId);
    if (!agent) return res.status(404).json({ error: '智能体不存在' });

    const knowledgeText = getAgentKnowledgeText(agent);

    const isFirstMessage = messages.length === 1 && messages[0].role === 'user';
    const systemPrompt = buildAgentChatSystemPrompt(agent, knowledgeText, isFirstMessage);
    const fullMessages = [{ role: 'system', content: systemPrompt }, ...messages];

    try {
        const privacyOpts = studentPrivacyOpts(req);
        let reply = await callLLM(fullMessages, agent.baseModel, privacyOpts);
        let speechAnalysis = null;

        reply = await finalizeAssistantReply(reply, agent, agent.baseModel, privacyOpts);

        if (analyzeSpeech && messages.length > 0) {
            const lastMessage = messages[messages.length - 1];
            if (lastMessage && lastMessage.role === 'user' && lastMessage.content) {
                speechAnalysis = analyzeSpeechInput(lastMessage.content, speechLang);
            }
        }

        if (agent.enableCoop && agent.coopModel) {
            try {
                const coopMessages = [
                    { role: 'system', content: buildCoopPolishSystemPrompt(agent) },
                    { role: 'user', content: reply }
                ];
                const polished = await callLLM(coopMessages, agent.coopModel, privacyOpts);
                reply = await finalizeAssistantReply(polished, agent, agent.coopModel, privacyOpts);
            } catch (err) { console.error('协同调用失败:', err.message); }
        }

        if (req.user.role === 'student') {
            const lastUser = [...messages].reverse().find((m) => m.role === 'user');
            await recordStudentChatMetrics(req, agent, {
                userMsgLen: lastUser ? (lastUser.content || '').length : 0,
                replyLen: (reply || '').length,
                messageCount: 1,
                isVoice: !!analyzeSpeech
            });
        }

        res.json({ reply, speechAnalysis, privacy: studentPrivacy.getPrivacyStatus() });
    } catch (error) {
        console.error('模型调用失败:', error.message);
        res.status(200).json({ reply: `🤖 模型调用失败：${error.message}，请检查API配置。` });
    }
});

function parseQuestionChatHistory(body) {
    if (!body.messages) return [];
    if (Array.isArray(body.messages)) return body.messages;
    if (typeof body.messages === 'string') {
        const parsed = JSON.parse(body.messages);
        if (!Array.isArray(parsed)) throw new Error('对话历史格式错误');
        return parsed;
    }
    throw new Error('对话历史格式错误');
}

function handleQuestionImageMulter(err, res, next) {
    if (err) {
        return res.status(400).json({ error: err.message || '图片上传失败' });
    }
    next();
}

/** 学生端：上传题目图至图床（SM.MS / remit 等），返回 HTTPS 公网链接 */
function handleHostUpload(req, res) {
    const file = req.file;
    (async () => {
        try {
            if (req.user.role !== 'student') {
                return res.status(403).json({ error: '仅学生可使用题目拍照上传' });
            }
            const validation = validateQuestionImageFile(file);
            if (!validation.ok) {
                return res.status(validation.status).json({ error: validation.message });
            }
            const result = await uploadQuestionImageToHost(
                file.path,
                file.originalname,
                validation.mime
            );
            res.json({ success: true, imageUrl: result.url, provider: result.provider });
        } catch (error) {
            console.error('图床上传失败:', error.message);
            res.status(500).json({ error: error.message || '图床上传失败' });
        } finally {
            safeUnlink(file && file.path);
        }
    })();
}

app.post('/api/chat/host-upload', verifyToken, (req, res, next) => {
    questionImageUpload.single('image')(req, res, (err) => handleQuestionImageMulter(err, res, next));
}, handleHostUpload);

app.post('/api/chat/remit-upload', verifyToken, (req, res, next) => {
    questionImageUpload.single('image')(req, res, (err) => handleQuestionImageMulter(err, res, next));
}, handleHostUpload);

app.post('/api/chat/question-image', verifyToken, (req, res, next) => {
    const hasRemitUrl = req.is('application/json') && req.body && req.body.imageUrl;
    if (hasRemitUrl) return next();
    questionImageUpload.single('image')(req, res, (err) => handleQuestionImageMulter(err, res, next));
}, async (req, res) => {
    const file = req.file;
    let tempPathToClean = file && file.path;
    try {
        if (req.user.role !== 'student') {
            return res.status(403).json({ error: '仅学生可使用题目拍照上传' });
        }

        const { agentId, message } = req.body;
        if (!agentId) {
            return res.status(400).json({ error: '缺少智能体 ID' });
        }

        const agents = readJSON(agentsFile, defaultAgents);
        const agent = agents.find((a) => a.id === agentId);
        if (!agent) {
            return res.status(404).json({ error: '智能体不存在' });
        }
        if (!isTeachingToolAgent(agent)) {
            return res.status(403).json({ error: '当前智能体的场景分类不支持题目图片上传' });
        }

        let history;
        try {
            history = parseQuestionChatHistory(req.body);
        } catch (e) {
            return res.status(400).json({ error: e.message });
        }

        let imageUrl = typeof req.body.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
        let imageHost = null;

        if (file) {
            const validation = validateQuestionImageFile(file);
            if (!validation.ok) {
                return res.status(validation.status).json({ error: validation.message });
            }
            const hosted = await uploadQuestionImageToHost(
                file.path,
                file.originalname,
                validation.mime
            );
            imageUrl = hosted.url;
            imageHost = hosted.provider;
        } else if (imageUrl) {
            const urlCheck = validateHostedImageUrl(imageUrl);
            if (!urlCheck.ok) {
                return res.status(urlCheck.status).json({ error: urlCheck.message });
            }
            imageUrl = urlCheck.url;
            const { verifyImageUrlReachable } = require('./lib/question-image-host');
            if (!(await verifyImageUrlReachable(imageUrl))) {
                return res.status(400).json({ error: '图片链接无法公网访问，请换一张图或重新上传' });
            }
        } else {
            return res.status(400).json({ error: '请上传题目图片或提供图床 HTTPS 链接' });
        }

        const privacyOpts = studentPrivacyOpts(req);
        let userText = typeof message === 'string' ? message.trim() : '';
        if (privacyOpts) {
            userText = studentPrivacy.redactText(userText, privacyOpts.username);
        }
        let ocrText = file
            ? await ocrQuestionImage(file.path)
            : await ocrQuestionImageFromUrl(imageUrl, uploadsDir);
        if (privacyOpts) {
            ocrText = studentPrivacy.redactText(ocrText, privacyOpts.username);
        }

        const knowledgeText = getAgentKnowledgeText(agent);
        const isFirstMessage = history.length === 0;
        const systemPrompt = buildAgentChatSystemPrompt(agent, knowledgeText, isFirstMessage);
        const visionConfig = getVisionModelConfig();
        if (!visionConfig || !visionConfig.url || !visionConfig.key) {
            return res.status(503).json({
                error: '未配置智谱 API：请在 .env 中设置 ZHIPU_API_KEY 与 ZHIPU_API_URL'
            });
        }

        const visionFallbackConfig = getVisionModelFallbackConfig();
        const textModelKey = getQuestionTextModelKey();
        const visionResult = await answerQuestionWithVision({
            visionConfig,
            visionFallbackConfig,
            systemPrompt,
            userText,
            ocrText,
            imageUrl,
            buildUserText: buildVisionUserText,
            fallbackTextLLM: async (messages) => {
                try {
                    return await callLLM(messages, textModelKey, privacyOpts);
                } catch (err) {
                    console.error(`题目解答文本模型 ${textModelKey} 失败，回退智能体基座:`, err.message);
                    return callLLM(messages, agent.baseModel, privacyOpts);
                }
            }
        });

        let reply = await finalizeAssistantReply(
            visionResult.reply,
            agent,
            visionResult.usedVision ? textModelKey : agent.baseModel,
            privacyOpts
        );

        if (agent.enableCoop && agent.coopModel && !visionResult.usedVision) {
            try {
                const coopMessages = [
                    { role: 'system', content: buildCoopPolishSystemPrompt(agent) },
                    { role: 'user', content: reply }
                ];
                reply = await finalizeAssistantReply(
                    await callLLM(coopMessages, agent.coopModel, privacyOpts),
                    agent,
                    agent.coopModel,
                    privacyOpts
                );
            } catch (err) {
                console.error('题目解答协同润色失败:', err.message);
            }
        }

        const historyUserContent = buildHistoryUserContent(userText, ocrText, imageUrl);
        await recordStudentChatMetrics(req, agent, {
            userMsgLen: historyUserContent.length,
            replyLen: (reply || '').length,
            messageCount: 1,
            isVoice: false
        });

        res.json({
            reply,
            ocrText,
            imageUrl: imageUrl || null,
            imageHost,
            usedVision: visionResult.usedVision,
            visionModel: visionResult.visionModel || null,
            visionError: visionResult.visionError || null,
            historyUserContent
        });
    } catch (error) {
        console.error('题目图片解答失败:', error.message);
        const status = error.response && error.response.status;
        let msg = error.message || '题目图片处理失败';
        if (status === 525) {
            msg = '视觉服务 SSL 连接失败(525)，已改为本地图片传输；请重试或检查网络';
        }
        res.status(500).json({ error: msg });
    } finally {
        safeUnlink(tempPathToClean);
    }
});

// ---------- 教师：学生账号管理 API ----------
function requireTeacher(req, res) {
    if (req.user.role !== 'teacher') {
        res.status(403).json({ error: '仅教师可执行此操作' });
        return false;
    }
    return true;
}

app.get('/api/admin/students', verifyToken, (req, res) => {
    try {
        if (!requireTeacher(req, res)) return;
        const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
        let students = userAdmin.listStudents(getUsers());
        if (q) {
            students = students.filter((s) => {
                return (s.username || '').toLowerCase().includes(q) ||
                    (s.email || '').toLowerCase().includes(q) ||
                    String(s.id).includes(q);
            });
        }
        res.json({ students, total: students.length });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.patch('/api/admin/students/:id', verifyToken, (req, res) => {
    try {
        if (!requireTeacher(req, res)) return;
        if (typeof req.body.disabled !== 'boolean') {
            return res.status(400).json({ error: '请提供 disabled 字段（true/false）' });
        }
        const users = getUsers();
        const result = userAdmin.setStudentDisabled(users, req.params.id, req.body.disabled);
        if (!result.ok) {
            return res.status(result.status || 400).json({ error: result.message });
        }
        saveUsers(users);
        res.json({
            success: true,
            message: req.body.disabled ? '已禁用该学生账号' : '已恢复该学生账号',
            student: result.user
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/admin/students/:id/reset-password', verifyToken, (req, res) => {
    try {
        if (!requireTeacher(req, res)) return;
        const users = getUsers();
        const result = userAdmin.resetStudentPassword(users, req.params.id, req.body.password);
        if (!result.ok) {
            return res.status(result.status || 400).json({ error: result.message });
        }
        saveUsers(users);
        res.json({
            success: true,
            message: '密码已重置',
            student: result.user
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/admin/students/:id', verifyToken, (req, res) => {
    try {
        if (!requireTeacher(req, res)) return;
        const users = getUsers();
        const studentId = req.params.id;
        const result = userAdmin.deleteStudent(users, studentId);
        if (!result.ok) {
            return res.status(result.status || 400).json({ error: result.message });
        }
        saveUsers(users);

        const eventsRemoved = learningAnalytics.purgeEventsForUser(studentId);
        const sessionsRemoved = chatSessions.clearAllForUser(studentId);
        const voiceRemoved = voiceRecordings.deleteAllForUser(studentId);

        res.json({
            success: true,
            message: '学生账号已删除',
            student: result.user,
            cleanup: {
                learningEvents: eventsRemoved,
                chatSessions: sessionsRemoved,
                voiceFiles: voiceRemoved
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ---------- 学情分析 API（须在 static 之前注册） ----------

app.post('/api/analytics/session', verifyToken, (req, res) => {
    try {
        if (req.user.role !== 'student') {
            return res.json({ success: true, skipped: true });
        }
        learningAnalytics.logSession(req.user, req.body || {});
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/analytics/overview', verifyToken, (req, res) => {
    try {
        if (!requireTeacher(req, res)) return;
        const days = parseInt(req.query.days, 10) || 14;
        const q = req.query.q || '';
        const users = getUsers();
        const agents = readJSON(agentsFile, defaultAgents);
        res.json(learningAnalytics.getOverview(users, agents, { days, q }));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/analytics/students/:id', verifyToken, (req, res) => {
    try {
        if (!requireTeacher(req, res)) return;
        const days = parseInt(req.query.days, 10) || 30;
        const users = getUsers();
        const agents = readJSON(agentsFile, defaultAgents);
        const detail = learningAnalytics.getStudentDetail(req.params.id, users, agents, days);
        if (!detail) return res.status(404).json({ error: '未找到该学生' });
        res.json(detail);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/analytics/batch', verifyToken, (req, res) => {
    try {
        if (!requireTeacher(req, res)) return;
        const days = parseInt(req.body.days, 10) || 14;
        const userIds = Array.isArray(req.body.userIds) ? req.body.userIds : [];
        const users = getUsers();
        const agents = readJSON(agentsFile, defaultAgents);
        res.json(learningAnalytics.getBatchStats(userIds, users, agents, days));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

function buildWeeklyReportForUser(user, days) {
    const users = getUsers();
    const agents = readJSON(agentsFile, defaultAgents);
    const events = readJSON(learningEventsFile, { events: [] }).events || [];
    return weeklyReport.buildStudentWeeklyReport(user.id, users, agents, { days, events });
}

app.get('/api/analytics/my-weekly-report', verifyToken, (req, res) => {
    try {
        if (req.user.role !== 'student') {
            return res.status(403).json({ error: '仅学生可查看学习周报' });
        }
        const days = parseInt(req.query.days, 10) || 7;
        const report = buildWeeklyReportForUser(req.user, days);
        if (!report) return res.status(404).json({ error: '无法生成周报' });
        res.json(report);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/analytics/my-weekly-report.pdf', verifyToken, async (req, res) => {
    try {
        if (req.user.role !== 'student') {
            return res.status(403).json({ error: '仅学生可导出学习周报' });
        }
        const days = parseInt(req.query.days, 10) || 7;
        const report = buildWeeklyReportForUser(req.user, days);
        if (!report) return res.status(404).json({ error: '无法生成周报' });

        const pdfBuffer = await generateWeeklyReportPdf(report);
        const safeName = (report.student.username || 'student').replace(/[^\w\u4e00-\u9fa5-]/g, '_');
        const filename = `学习周报_${safeName}_${report.periodLabel.replace(/\s/g, '')}.pdf`;

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
        res.send(pdfBuffer);
    } catch (err) {
        console.error('导出学习周报 PDF 失败:', err.message);
        res.status(500).json({ error: err.message || 'PDF 生成失败' });
    }
});

function analyzeSpeechInput(text, lang) {
    const corrections = [];
    const suggestions = [];
    const seenWords = new Set();
    
    const words = text.split(/\s+/).filter(w => w.length > 1);
    const textLength = text.length;
    
    let score = 80;
    if (textLength < 5) score = 65;
    else if (textLength > 50) score = 85;
    score += Math.floor(Math.random() * 10) - 5;
    score = Math.max(50, Math.min(95, score));
    
    if (words.length > 0) {
        const selectedWords = words.slice(0, Math.min(2, words.length));
        
        selectedWords.forEach(word => {
            const lowerWord = word.toLowerCase().replace(/[^a-zA-Z\u4e00-\u9fff]/g, '');
            if (seenWords.has(lowerWord)) return;
            seenWords.add(lowerWord);
            
            if (lang === 'en-US') {
                const phonetic = getEnglishPhonetic(lowerWord);
                corrections.push({
                    original: word,
                    corrected: `${word} ${phonetic}`
                });
            } else {
                corrections.push({
                    original: word,
                    corrected: `${word} - 注意声调`
                });
            }
        });
    }
    
    if (lang === 'en-US') {
        suggestions.push('注意单词重音位置');
        suggestions.push('多听标准发音音频');
        suggestions.push('慢速朗读练习');
    } else {
        suggestions.push('注意声调变化');
        suggestions.push('发音要饱满清晰');
        suggestions.push('多跟读练习');
    }
    
    return { score, corrections, suggestions };
}

function getEnglishPhonetic(word) {
    const phonetics = {
        'hello': '/həˈloʊ/',
        'how': '/haʊ/',
        'are': '/ɑːr/',
        'you': '/juː/',
        'good': '/ɡʊd/',
        'morning': '/ˈmɔːrnɪŋ/',
        'afternoon': '/ˌæftərˈnuːn/',
        'evening': '/ˈiːvnɪŋ/',
        'thank': '/θæŋk/',
        'thanks': '/θæŋks/',
        'please': '/pliːz/',
        'sorry': '/ˈsɑːri/',
        'excuse': '/ɪkˈskjuːs/',
        'me': '/miː/',
        'help': '/help/',
        'yes': '/jes/',
        'no': '/noʊ/',
        'okay': '/oʊˈkeɪ/',
        'bye': '/baɪ/',
        'goodbye': '/ˌɡʊdˈbaɪ/',
        'see': '/siː/',
        'later': '/ˈleɪtər/',
        'today': '/təˈdeɪ/',
        'tomorrow': '/təˈmɑːroʊ/',
        'yesterday': '/ˈjestərdeɪ/',
        'friend': '/frend/',
        'family': '/ˈfæməli/',
        'school': '/skuːl/',
        'work': '/wɜːrk/',
        'home': '/hoʊm/',
        'happy': '/ˈhæpi/',
        'sad': '/sæd/',
        'angry': '/ˈæŋɡri/',
        'tired': '/ˈtaɪərd/',
        'hungry': '/ˈhʌŋɡri/',
        'thirsty': '/ˈθɜːrsti/'
    };
    return phonetics[word.toLowerCase()] || `/${word.toLowerCase()}/`;
}

ensurePublicUploadDir();
app.use(
    '/public-uploads',
    express.static(path.join(__dirname, 'data', 'public-uploads'), { maxAge: '7d' })
);
app.use(express.static('public'));

app.use((req, res) => {
    if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: '接口不存在', path: req.path });
    }
    res.status(404).send('Not Found');
});

const reportPdfFont = ensureBundledFont() || resolveChineseFont();
if (reportPdfFont) {
    console.log('📄 学习周报 PDF 字体:', reportPdfFont);
} else {
    console.warn('⚠️ 学习周报 PDF：未找到中文字体，导出可能失败。请运行 npm run setup:report-font');
}

app.listen(PORT, () => {
    console.log(`🚀 平台已启动: http://localhost:${PORT}`);
    console.log('📚 知识库文件目录:', kbFilesDir);
    const visionCfg = getVisionModelConfig();
    const textCfg = getQuestionTextModelConfig();
    console.log(
        '📷 题目拍照: 图床',
        (process.env.QUESTION_IMAGE_HOSTS || 'smms,remit,imgbb,public'),
        '→ 视觉',
        visionCfg && visionCfg.model ? visionCfg.model : '未配置',
        '| 文本:',
        textCfg && textCfg.model ? textCfg.model : '未配置'
    );
    console.log('已注册的模型:', Object.keys(modelConfig).filter(k => modelConfig[k].url && modelConfig[k].key));
});