require('dotenv').config();
const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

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

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(path.join(__dirname, 'uploads'))) fs.mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });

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

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use((req, res, next) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    next();
});

const upload = multer({
    dest: 'uploads/',
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

// ---------- 用户认证 API ----------
// 获取用户列表（从文件读取）
function getUsers() {
    return readJSON(usersFile, defaultUsers);
}

// 学生注册 API
app.post('/api/register', (req, res) => {
    const { username, password, confirmPassword, email } = req.body;

    // 验证参数
    if (!username || username.length < 3 || username.length > 20) {
        return res.json({ success: false, message: '用户名长度必须在3-20字符之间' });
    }

    if (!password || password.length < 6) {
        return res.json({ success: false, message: '密码长度至少6位' });
    }

    if (password !== confirmPassword) {
        return res.json({ success: false, message: '两次输入的密码不一致' });
    }

    // 检查用户名是否已存在
    const users = getUsers();
    const existingUser = users.find(u => u.username === username);
    if (existingUser) {
        return res.json({ success: false, message: '用户名已存在，请选择其他用户名' });
    }

    // 生成用户ID
    const newUserId = (users.length + 1).toString();

    // 创建新用户
    const newUser = {
        id: newUserId,
        username: username,
        password: password,
        role: 'student',
        email: email || '',
        createdAt: new Date().toISOString()
    };

    users.push(newUser);
    writeJSON(usersFile, users);

    // 返回成功信息
    res.json({
        success: true,
        message: '注册成功，请登录',
        userId: newUserId,
        username: username,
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
    
    req.user = user;
    next();
}

app.post('/api/login', (req, res) => {
    const { username, password, role } = req.body;
    
    const users = getUsers();
    const user = users.find(u => u.username === username && u.password === password && u.role === role);
    
    if (user) {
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

app.get('/api/user', (req, res) => {
    const token = req.headers.authorization;
    if (token) {
        const users = getUsers();
        const userId = token.split('-')[2];
        const user = users.find(u => u.id === userId);
        if (user) {
            res.json({ success: true, user: { id: user.id, username: user.username, role: user.role } });
            return;
        }
    }
    res.json({ success: false, message: '未登录' });
});

// ---------- 智能体 API ----------
app.get('/api/agents', verifyToken, (req, res) => {
    try { res.json(readJSON(agentsFile, defaultAgents)); }
    catch (err) { res.status(500).json({ error: err.message }); }
});
app.get('/api/agent-icons', verifyToken, (req, res) => {
    try {
        const iconsFile = path.join(dataDir, 'agent-icons.json');
        const icons = JSON.parse(fs.readFileSync(iconsFile, 'utf-8'));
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
        res.status(201).json(newAgent);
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
        res.status(204).send();
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ---------- 知识库 API ----------
app.get('/api/knowledge', verifyToken, (req, res) => {
    try {
        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        const agents = readJSON(agentsFile, defaultAgents);
        const result = knowledge.map(kb => {
            const linkedAgents = agents.filter(a => a.knowledgeIds && a.knowledgeIds.includes(kb.id))
                .map(a => ({ id: a.id, name: a.name }));
            return { ...kb, linkedAgents };
        });
        res.json(result);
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
        res.json({ ...kb, linkedAgents });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/knowledge/upload', verifyToken, upload.single('file'), async (req, res) => {
    if (req.user.role !== 'teacher') {
        return res.status(403).json({ error: '只有教师可以上传知识库' });
    }
    try {
        if (!req.file) return res.status(400).json({ error: '请上传文件' });
        const allowedExt = ['.txt', '.md', '.csv', '.pdf', '.docx'];
        
        // 使用前端传递的文件名（已编码）
        let originalName = req.file.originalname;
        if (req.body.filename) {
            try {
                originalName = decodeURIComponent(req.body.filename);
            } catch (e) {
                console.log('文件名解码失败，使用原始名称:', e.message);
            }
        }
        
        const ext = path.extname(originalName).toLowerCase();
        if (!allowedExt.includes(ext)) {
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ error: '仅支持 .txt, .md, .csv, .pdf, .docx 格式文件，旧版 .doc 不支持，请另存为 .docx 或使用手动创建' });
        }
        
        console.log(`开始处理文件: ${originalName}, 扩展名: ${ext}, 路径: ${req.file.path}`);
        
        let content = '';
        let fileType = ext.replace('.', '').toUpperCase();
        
        try {
            if (ext === '.pdf') {
                console.log('解析PDF文件...');
                const dataBuffer = fs.readFileSync(req.file.path);
                const pdfData = await pdfParse(dataBuffer);
                content = pdfData.text;
                fileType = 'PDF';
            } else if (ext === '.docx' || ext === '.doc') {
                console.log('解析Word文档...');
                try {
                    const result = await mammoth.extractRawText({ path: req.file.path });
                    content = result.value;
                    fileType = 'DOCX';
                } catch (docErr) {
                    console.error('Word文档解析失败:', docErr.message);
                    throw new Error(`Word文档解析失败，请确保是有效的.docx文件。错误: ${docErr.message}`);
                }
            } else {
                // 文本文件直接读取UTF8
                console.log('解析文本文件...');
                content = fs.readFileSync(req.file.path, 'utf8');
            }
        } catch (parseErr) {
            console.error('文件解析错误:', parseErr.message);
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ error: '文件解析失败: ' + parseErr.message });
        }
        
        if (!content || content.trim().length === 0) {
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ error: '文件内容为空或无法解析' });
        }
        
        const preview = content.substring(0, 200) + (content.length > 200 ? '...' : '');
        const charCount = content.length;
        const wordCount = content.replace(/\s+/g, '').length;
        const newKb = {
            id: Date.now().toString(),
            name: originalName,
            contentPreview: preview,
            fullContent: content,
            charCount: charCount,
            wordCount: wordCount,
            fileType: fileType,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            createdBy: req.user.username
        };
        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        knowledge.push(newKb);
        writeJSON(knowledgeFile, knowledge);
        fs.unlinkSync(req.file.path);
        res.status(201).json(newKb);
    } catch (err) {
        console.error('文件上传错误:', err.message);
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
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
        const newKb = {
            id: Date.now().toString(),
            name: name,
            contentPreview: preview,
            fullContent: content,
            charCount: charCount,
            wordCount: wordCount,
            fileType: 'TXT',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            createdBy: req.user.username
        };
        const knowledge = readJSON(knowledgeFile, defaultKnowledge);
        knowledge.push(newKb);
        writeJSON(knowledgeFile, knowledge);
        res.status(201).json(newKb);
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
        knowledge[idx].updatedAt = new Date().toISOString();
        writeJSON(knowledgeFile, knowledge);
        res.json(knowledge[idx]);
    } catch (err) { res.status(500).json({ error: err.message }); }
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
        knowledge = knowledge.filter(k => k.id !== req.params.id);
        writeJSON(knowledgeFile, knowledge);
        res.json({ success: true, message: '删除成功' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

async function callLLM(messages, modelKey) {
    const config = modelConfig[modelKey];
    if (!config || !config.url || !config.key) {
        throw new Error(`模型 ${modelKey} 未配置 API 密钥，请检查环境变量`);
    }
    
    try {
        const response = await axios.post(config.url, {
            model: config.model,
            messages: messages,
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

app.post('/api/chat', verifyToken, async (req, res) => {
    const { agentId, messages, analyzeSpeech, speechLang } = req.body;
    if (!agentId || !messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: '缺少参数或消息格式错误' });
    }
    const agents = readJSON(agentsFile, defaultAgents);
    const agent = agents.find(a => a.id === agentId);
    if (!agent) return res.status(404).json({ error: '智能体不存在' });

    let knowledgeText = '';
    if (agent.knowledgeIds && agent.knowledgeIds.length > 0) {
        const allKb = readJSON(knowledgeFile, defaultKnowledge);
        const relatedKb = allKb.filter(kb => agent.knowledgeIds.includes(kb.id));
        if (relatedKb.length) {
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
            knowledgeText = kbParts.join('\n\n');
        }
    }

    let systemPrompt = agent.systemPrompt;
    if (knowledgeText) {
        systemPrompt += `\n\n## 参考知识库内容（请优先使用以下信息回答）\n${knowledgeText}\n`;
    }
    if (agent.workflow === '反思教学流') {
        systemPrompt += '\n你需要在回答后进行自我反思，指出回答可能存在的不足，并给出改进建议。';
    } else if (agent.workflow === '角色扮演流') {
        systemPrompt += '\n请始终保持角色设定，使用符合该角色身份的语气和知识。';
    }
    
    // 判断是否是第一次对话（只有用户一条消息）
    const isFirstMessage = messages.length === 1 && messages[0].role === 'user';
    if (isFirstMessage) {
        systemPrompt += '\n【重要】这是用户的第一条消息，你已经在界面上显示过欢迎语了，请直接回答用户的问题，绝对不要再次发送任何问候语或欢迎语！';
    } else {
        systemPrompt += '\n【重要】请直接回答用户的问题，不要发送问候语或欢迎语。';
    }
    
    // 移除任何可能包含问候语的对话历史（只对模型回复，不对欢迎语）
    const filteredMessages = messages.filter(msg => {
        if (msg.role === 'assistant') {
            const content = msg.content || '';
            // 不过滤掉欢迎语，因为我们用skipHistory参数没有把它加入对话历史
            // 这里主要是为了防止模型生成重复的问候语
            return true;
        }
        return true;
    });

    // 确保没有传递问候语给模型
    const fullMessages = [{ role: 'system', content: systemPrompt }, ...filteredMessages];

    try {
        let reply = await callLLM(fullMessages, agent.baseModel);
        let speechAnalysis = null;

        // 过滤掉回复中的问候语（最后一道防线）
        const greetingPatterns = [
            /^您好，我是.*请问有什么可以帮助您[?]\s*/i,
            /^你好，我是.*请问有什么可以帮助您[?]\s*/i,
            /^欢迎使用.*请开始您的提问\s*/i,
            /^请问有什么可以帮助您[?]\s*/i,
            /^你好，我是.*\s*/i,
            /^您好，我是.*\s*/i
        ];
        
        greetingPatterns.forEach(pattern => {
            reply = reply.replace(pattern, '');
        });
        
        reply = reply.trim();
        if (!reply) {
            reply = '请继续您的问题。';
        }

        if (analyzeSpeech && messages.length > 0) {
            const lastMessage = messages[messages.length - 1];
            if (lastMessage && lastMessage.role === 'user' && lastMessage.content) {
                speechAnalysis = analyzeSpeechInput(lastMessage.content, speechLang);
            }
        }

        if (agent.enableCoop && agent.coopModel) {
            try {
                const coopMessages = [
                    { role: 'system', content: `润色以下回复，使其更流畅、更有鼓励性，不要改变核心信息：${reply}` },
                    { role: 'user', content: '请润色' }
                ];
                const polished = await callLLM(coopMessages, agent.coopModel);
                reply = polished;
            } catch (err) { console.error('协同调用失败:', err.message); }
        }
        res.json({ reply, speechAnalysis });
    } catch (error) {
        console.error('模型调用失败:', error.message);
        res.status(200).json({ reply: `🤖 模型调用失败：${error.message}，请检查API配置。` });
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

app.listen(PORT, () => {
    console.log(`🚀 平台已启动: http://localhost:${PORT}`);
    console.log('已注册的模型:', Object.keys(modelConfig).filter(k => modelConfig[k].url && modelConfig[k].key));
});