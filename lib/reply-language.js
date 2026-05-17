/**
 * 检测并纠正非预期语言的模型回复（如越南语混排）
 */

const VIET_DIACRITICS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function countCjk(text) {
    return (text.match(/[\u4e00-\u9fff]/g) || []).length;
}

function countLatinLetters(text) {
    return (text.match(/[a-zA-Z\u00c0-\u024f\u1e00-\u1eff]/g) || []).length;
}

/** 回复是否明显偏离简体中文（含越南语等拉丁语系混排） */
function isUndesiredReplyLanguage(text) {
    if (!text || typeof text !== 'string') return false;
    const trimmed = text.trim();
    if (trimmed.length < 12) return false;

    const cjk = countCjk(trimmed);
    const latin = countLatinLetters(trimmed);
    const total = cjk + latin;
    if (total < 8) return false;

    const cjkRatio = cjk / total;
    if (VIET_DIACRITICS.test(trimmed) && cjkRatio < 0.55) return true;
    if (cjkRatio < 0.2 && latin > 30) return true;
    return false;
}

function buildChineseRewriteMessages(reply) {
    return [
        {
            role: 'system',
            content:
                '你是中文教育平台的文字编辑。将用户给出的内容改写为通顺、自然的简体中文正文。' +
                '保持原意与教育场景语气，不要添加前言或解释。禁止越南语、英语段落或其他外语。' +
                '若原文含「反思与提升」结构，保留该中文标题与分点。'
        },
        { role: 'user', content: reply }
    ];
}

module.exports = {
    isUndesiredReplyLanguage,
    buildChineseRewriteMessages
};
