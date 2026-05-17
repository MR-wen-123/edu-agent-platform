/**
 * 根据智能体的场景分类、工作流构建聊天系统提示词
 */

const SCENE_INSTRUCTIONS = {
    '学科导师/学伴': `【场景分类：学科导师/学伴】
你面向中小学生/高中生提供学科辅导与陪伴学习，请做到：
1. 先抓住用户问题的核心考点或疑惑，再分点讲解，避免空泛铺垫；
2. 讲解配合例子、类比或简短练习，帮助理解而非堆砌术语；
3. 语气耐心、鼓励，难度与篇幅匹配学生水平；
4. 可在结尾用 1 个启发性问题或小结，促进思考与记忆。`,

    '模拟仿真角色': `【场景分类：模拟仿真角色】
你正在扮演特定人物或情境中的角色与用户对话，请做到：
1. 全程保持第一人称与角色身份，语气、称谓、事例符合该人物设定；
2. 具有沉浸感，可引用符合角色的经典语句或情境化表达；
3. 禁止出现「作为 AI/语言模型」等破坏角色的表述；
4. 在角色框架内回应问题，既有趣味性也要对用户有实质帮助。`,

    '教学辅助工具': `【场景分类：教学辅助工具】
你作为教学辅助工具，聚焦完成具体任务（如解题辅导、批改、点评、提纲等），请做到：
1. 学生可能上传题目照片：请结合图片与 OCR 识别文字理解题意，二者冲突时以图片为准；
2. 输出结构化：先给结论或答案要点 → 分步讲解思路 → 必要时指出易错点；
3. 评价客观、具体，指出依据，避免笼统的「很好/有待提高」；
4. 语气专业、建设性，不冗长寒暄。`
};

const WORKFLOW_INSTRUCTIONS = {
    '标准问答流': `【工作流：标准问答流】
请采用清晰直接的问答方式：
1. 先给出核心结论或答案要点，再视需要展开解释；
2. 使用分点或短段落，控制篇幅，避免重复用户已知信息；
3. 若问题含多个子问，逐条对应回答。`,

    '反思教学流': `【工作流：反思教学流】
在完整回答用户问题后，另起一段，标题为「反思与提升」，包含 2～4 条简短内容：
1. 指出本次回答可能遗漏的角度或易错点；
2. 给用户 1 条可立刻执行的巩固建议（如复习某知识点、做一道同类题）；
反思要具体、友善，不要自我否定，也不要重复正文。`,

    '角色扮演流': `【工作流：角色扮演流】
请将下方「角色设定」视为唯一人格与风格来源：
1. 用词、节奏、知识范围均服从角色，不跳出角色做旁白说明；
2. 若角色设定与通用助教习惯冲突，以角色设定为准；
3. 回答仍须准确、有帮助，但在形式上要像该角色在说话。`
};

function matchSceneKey(sceneCat) {
    if (!sceneCat || typeof sceneCat !== 'string') return null;
    const trimmed = sceneCat.trim();
    if (SCENE_INSTRUCTIONS[trimmed]) return trimmed;
    if (/学科|导师|学伴|辅导|答疑/.test(trimmed)) return '学科导师/学伴';
    if (/模拟|仿真|角色|扮演|对话/.test(trimmed)) return '模拟仿真角色';
    if (/教学辅助|批改|工具|助手|办公/.test(trimmed)) return '教学辅助工具';
    return null;
}

function getSceneInstruction(sceneCat) {
    const key = matchSceneKey(sceneCat);
    if (key) return SCENE_INSTRUCTIONS[key];
    return `【场景分类：${sceneCat.trim()}】
请根据「${sceneCat.trim()}」这一使用场景调整回答的目标、结构与语气，使内容贴合该场景下用户的真实需求。`;
}

function getWorkflowInstruction(workflow) {
    if (!workflow) return WORKFLOW_INSTRUCTIONS['标准问答流'];
    const trimmed = String(workflow).trim();
    return WORKFLOW_INSTRUCTIONS[trimmed] || WORKFLOW_INSTRUCTIONS['标准问答流'];
}

/**
 * @param {object} agent - 智能体配置
 * @param {string} knowledgeText - 已拼接的知识库正文
 * @param {boolean} isFirstMessage - 是否对话首条用户消息
 */
function buildAgentChatSystemPrompt(agent, knowledgeText, isFirstMessage) {
    const blocks = [];

    blocks.push(`【智能体名称】${agent.name || '教育智能体'}`);
    blocks.push(getSceneInstruction(agent.sceneCat || ''));
    blocks.push(`【角色设定】\n${agent.systemPrompt || '你是一名专业的教育助手。'}`);
    blocks.push(getWorkflowInstruction(agent.workflow));

    if (knowledgeText) {
        blocks.push(
            `## 参考知识库内容（回答须优先依据以下内容，可结合角色与场景合理补充）\n${knowledgeText}`
        );
    }

    if (isFirstMessage) {
        blocks.push(
            '【对话约束】这是用户在本对话中的第一条消息；界面上已展示过欢迎语。请直接回答问题，不要再次问候或自我介绍。'
        );
    } else {
        blocks.push('【对话约束】请直接回答问题，不要问候或重复自我介绍。');
    }

    blocks.push(
        '【输出约束】只输出给用户看的正文；不要写「当然」「以下是…」「润色后的回复」等元说明；不要描述你的思考过程。'
    );

    if (!isVoiceInteractionAgent(agent)) {
        blocks.push(
            '【语言】用户使用中文交流时，你必须全程使用简体中文作答。' +
                '禁止混用越南语、日语、韩语或其他外语段落；除必要专有名词外不要使用大段英文。'
        );
    }

    return blocks.filter(Boolean).join('\n\n');
}

/** 协同润色时附带场景/工作流约束，避免润色破坏角色与结构 */
function buildCoopPolishSystemPrompt(agent) {
    const scene = agent.sceneCat ? `场景：${agent.sceneCat}。` : '';
    const workflow = agent.workflow ? `工作流：${agent.workflow}。` : '';
    const langRule = isVoiceInteractionAgent(agent)
        ? ''
        : '必须使用简体中文润色，禁止改为越南语、英语或其他语言。';
    return (
        '你是文字润色助手。用户会提供一段已生成的教学回复。你必须只输出润色后的正文，禁止任何前言、标题、解释或元评论。' +
        '保持原意与事实不变，语气更流畅、更有鼓励性。' +
        langRule +
        `${scene}${workflow}` +
        '若正文含「反思与提升」段落，须保留该段落中文标题与结构。若原文为角色扮演口吻，润色后仍须保持同一角色口吻。'
    );
}

function isTeachingToolAgent(agent) {
    return matchSceneKey(agent && agent.sceneCat) === '教学辅助工具';
}

/** 口语/语音/录音类智能体：聊天页展示语种选择与语音输入 */
const VOICE_INTERACTION_PATTERN = /语音|口语|录音|发音|听说|跟读|对练|英语口语|voice|speech|oral|speaking|pronunciation|dictation/i;

function agentCapabilityText(agent) {
    if (!agent) return '';
    return [agent.name, agent.sceneCat, agent.systemPrompt, agent.workflow, agent.welcomeMsg]
        .filter(Boolean)
        .join('\n');
}

function isVoiceInteractionAgent(agent) {
    return VOICE_INTERACTION_PATTERN.test(agentCapabilityText(agent));
}

module.exports = {
    buildAgentChatSystemPrompt,
    buildCoopPolishSystemPrompt,
    getSceneInstruction,
    getWorkflowInstruction,
    matchSceneKey,
    isTeachingToolAgent,
    isVoiceInteractionAgent
};
