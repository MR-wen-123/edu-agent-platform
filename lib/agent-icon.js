/**
 * 根据智能体场景分类、工作流与名称/提示词关键词自动分配 emoji 图标
 */

const SCENE_DEFAULT_POOLS = {
    '学科导师/学伴': ['🎓', '📚', '✏️', '🔬', '📝'],
    '模拟仿真角色': ['🎭', '🎎', '👤', '🏮', '📜'],
    '教学辅助工具': ['🛠️', '📋', '🔧', '📊', '✅']
};

const WORKFLOW_ICONS = {
    '标准问答流': '💬',
    '反思教学流': '💡',
    '角色扮演流': '🎭'
};

/** 名称与提示词关键词 → 图标（按优先级排列） */
const KEYWORD_RULES = [
    { pattern: /英语|口语|english|esl|口译|speaking/i, icon: '🗣️' },
    { pattern: /文言|古文|诗词|文言文|古诗/i, icon: '📜' },
    { pattern: /数学|几何|代数|函数|奥数|calculus/i, icon: '📐' },
    { pattern: /物理|力学|电磁/i, icon: '⚛️' },
    { pattern: /化学|元素|分子/i, icon: '🧪' },
    { pattern: /生物|细胞|遗传/i, icon: '🧬' },
    { pattern: /历史|朝代|史料/i, icon: '🏛️' },
    { pattern: /地理|地图|气候/i, icon: '🌍' },
    { pattern: /孔子|老子|庄子|苏轼|李白|杜甫|鲁迅|名人|扮演|对话·|人物/i, icon: '🏮' },
    { pattern: /作文|写作|习作|议论文/i, icon: '✍️' },
    { pattern: /阅读|阅读理解/i, icon: '📖' },
    { pattern: /编程|代码|python|javascript|算法/i, icon: '💻' },
    { pattern: /心理|情绪|辅导/i, icon: '💭' },
    { pattern: /音乐|乐理|钢琴/i, icon: '🎵' },
    { pattern: /美术|绘画|素描/i, icon: '🎨' },
    { pattern: /体育|运动|篮球/i, icon: '⚽' },
    { pattern: /科学|实验|探究/i, icon: '🔬' },
    { pattern: /批改|作业|试卷|出题|解题|题目/i, icon: '📝' },
    { pattern: /思政|道德|法治/i, icon: '⚖️' }
];

const SCENE_KEYWORD_BOOST = [
    { scene: /模拟仿真|角色/, pattern: /扮演|仿真|对话/, icon: '🎭' },
    { scene: /教学辅助/, pattern: /批改|评|测|卷/, icon: '✅' }
];

function hashString(str) {
    let h = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
        h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
}

function matchSceneKey(sceneCat) {
    if (!sceneCat || typeof sceneCat !== 'string') return null;
    const t = sceneCat.trim();
    if (SCENE_DEFAULT_POOLS[t]) return t;
    for (const key of Object.keys(SCENE_DEFAULT_POOLS)) {
        if (t.includes(key) || key.includes(t)) return key;
    }
    if (/导师|学伴|学科|辅导|助教/.test(t)) return '学科导师/学伴';
    if (/模拟|仿真|角色/.test(t)) return '模拟仿真角色';
    if (/教学|辅助|工具/.test(t)) return '教学辅助工具';
    return null;
}

function matchKeywordIcon(text) {
    const hay = String(text || '');
    if (!hay) return '';
    for (const rule of KEYWORD_RULES) {
        if (rule.pattern.test(hay)) return rule.icon;
    }
    return '';
}

function pickScenePoolIcon(sceneKey, agent) {
    const pool = SCENE_DEFAULT_POOLS[sceneKey] || SCENE_DEFAULT_POOLS['学科导师/学伴'];
    const seed = hashString(
        [agent.id, agent.name, agent.sceneCat, agent.workflow].filter(Boolean).join('|')
    );
    return pool[seed % pool.length];
}

/**
 * @param {object} agent - 含 name, sceneCat, workflow, systemPrompt, baseModel 等
 * @returns {string} 单个 emoji（或短组合），最长 8 字符以兼容存储
 */
function assignAgentIcon(agent) {
    if (!agent) return '🤖';

    const name = agent.name || '';
    const prompt = agent.systemPrompt || '';
    const combined = `${name}\n${prompt}`;
    const sceneKey = matchSceneKey(agent.sceneCat);

    let icon = matchKeywordIcon(name);
    if (!icon) icon = matchKeywordIcon(prompt);
    if (!icon && sceneKey) {
        for (const boost of SCENE_KEYWORD_BOOST) {
            if (boost.scene.test(agent.sceneCat || '') && boost.pattern.test(combined)) {
                icon = boost.icon;
                break;
            }
        }
    }

    if (!icon && agent.workflow && WORKFLOW_ICONS[agent.workflow]) {
        if (sceneKey === '模拟仿真角色' || agent.workflow === '角色扮演流') {
            icon = WORKFLOW_ICONS['角色扮演流'];
        } else if (sceneKey === '教学辅助工具' && agent.workflow === '反思教学流') {
            icon = WORKFLOW_ICONS['反思教学流'];
        } else if (!sceneKey || sceneKey === '学科导师/学伴') {
            icon = WORKFLOW_ICONS[agent.workflow];
        }
    }

    if (!icon && /豆包.*角色|角色版/.test(agent.baseModel || '') && sceneKey === '模拟仿真角色') {
        icon = '🎭';
    }

    if (!icon && sceneKey) {
        icon = pickScenePoolIcon(sceneKey, agent);
    }

    if (!icon) {
        icon = pickScenePoolIcon('学科导师/学伴', agent);
    }

    return String(icon).slice(0, 8);
}

module.exports = {
    assignAgentIcon,
    matchSceneKey
};
