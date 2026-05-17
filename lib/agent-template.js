/**
 * 智能体配置模板导出 / 导入
 */

const TEMPLATE_FORMAT = 'edu-agent-template';
const TEMPLATE_VERSION = 1;

const VALID_MODELS = new Set([
    'DeepSeek-V2',
    '豆包(角色版)',
    '智谱GLM-4',
    '智谱GLM-4-Flash',
    '智谱GLM-4V',
    '文心一言4.0'
]);

const VALID_WORKFLOWS = new Set(['标准问答流', '反思教学流', '角色扮演流']);

function sanitizeAgentFields(raw) {
    const a = raw || {};
    return {
        name: String(a.name || '').trim().slice(0, 80),
        systemPrompt: String(a.systemPrompt || '').trim().slice(0, 12000),
        sceneCat: String(a.sceneCat || '学科导师/学伴').trim().slice(0, 80),
        baseModel: VALID_MODELS.has(a.baseModel) ? a.baseModel : '智谱GLM-4',
        workflow: VALID_WORKFLOWS.has(a.workflow) ? a.workflow : '标准问答流',
        welcomeMsg: String(a.welcomeMsg || '').trim().slice(0, 500),
        enableCoop: !!a.enableCoop,
        coopModel: a.enableCoop && VALID_MODELS.has(a.coopModel) ? a.coopModel : ''
    };
}

function buildTemplateFromAgent(agent, { icon, knowledgeList, exportedBy } = {}) {
    if (!agent) throw new Error('智能体不存在');

    const knowledgeRefs = (agent.knowledgeIds || [])
        .map((kid) => {
            const kb = (knowledgeList || []).find((k) => k.id === kid);
            if (!kb) return null;
            const preview = (kb.contentPreview || kb.fullContent || '').slice(0, 400);
            return {
                name: kb.name,
                fileType: kb.fileType || '',
                contentPreview: preview
            };
        })
        .filter(Boolean);

    const fields = sanitizeAgentFields(agent);

    return {
        format: TEMPLATE_FORMAT,
        version: TEMPLATE_VERSION,
        exportedAt: new Date().toISOString(),
        templateName: fields.name,
        description: `由「${fields.name}」导出的智能体配置模板`,
        exportedBy: exportedBy || '',
        agent: {
            ...fields,
            icon: icon || ''
        },
        knowledgeRefs
    };
}

function parseTemplatePayload(body) {
    let data = body;
    if (typeof body === 'string') {
        data = JSON.parse(body);
    }
    if (!data || data.format !== TEMPLATE_FORMAT) {
        throw new Error('不是有效的智能体模板文件（缺少 format: edu-agent-template）');
    }
    if (!data.agent || !data.agent.name || !data.agent.systemPrompt) {
        throw new Error('模板缺少智能体名称或系统提示词');
    }
    return data;
}

function uniqueAgentName(name, agents) {
    const base = String(name || '导入的智能体').trim() || '导入的智能体';
    if (!agents.some((a) => a.name === base)) return base;
    let i = 2;
    while (agents.some((a) => a.name === `${base} (导入${i})`)) i += 1;
    return `${base} (导入${i})`;
}

function mapKnowledgeRefs(knowledgeRefs, knowledgeList) {
    const linked = [];
    const missing = [];
    const ids = [];

    (knowledgeRefs || []).forEach((ref) => {
        const refName = String(ref.name || '').trim().toLowerCase();
        if (!refName) return;
        const kb = (knowledgeList || []).find(
            (k) => String(k.name || '').trim().toLowerCase() === refName
        );
        if (kb) {
            if (!ids.includes(kb.id)) {
                ids.push(kb.id);
                linked.push(kb.name);
            }
        } else {
            missing.push(ref.name);
        }
    });

    return { knowledgeIds: ids, linked, missing };
}

function importTemplateFromPayload(template, agents, knowledgeList) {
    const parsed = parseTemplatePayload(template);
    const fields = sanitizeAgentFields(parsed.agent);
    fields.name = uniqueAgentName(fields.name, agents);

    const { knowledgeIds, linked, missing } = mapKnowledgeRefs(
        parsed.knowledgeRefs,
        knowledgeList
    );

    const newAgent = {
        ...fields,
        id: Date.now().toString(),
        knowledgeIds
    };

    const icon = parsed.agent && parsed.agent.icon ? String(parsed.agent.icon).trim() : '';

    return {
        agent: newAgent,
        icon,
        knowledgeLinked: linked,
        knowledgeMissing: missing,
        templateName: parsed.templateName || fields.name
    };
}

function templateFilename(template) {
    const safe = String(template.templateName || 'agent-template')
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
        .slice(0, 40);
    return `${safe || 'agent-template'}.json`;
}

module.exports = {
    TEMPLATE_FORMAT,
    buildTemplateFromAgent,
    parseTemplatePayload,
    importTemplateFromPayload,
    templateFilename,
    sanitizeAgentFields
};
