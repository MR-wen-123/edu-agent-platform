/**
 * 对话展示层（displayLog）字段校验
 */

const MAX_TEXT = 8000;
const MAX_URL = 2048;

function sanitizeSpeechAnalysis(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const score = Math.max(0, Math.min(100, parseInt(raw.score, 10) || 0));
    const corrections = Array.isArray(raw.corrections)
        ? raw.corrections.slice(0, 8).map((c) => ({
              original: String(c.original || '').slice(0, 120),
              corrected: String(c.corrected || '').slice(0, 200)
          }))
        : [];
    const suggestions = Array.isArray(raw.suggestions)
        ? raw.suggestions.slice(0, 6).map((s) => String(s).slice(0, 200))
        : [];
    if (!score && !corrections.length && !suggestions.length) return null;
    return { score, corrections, suggestions };
}

function sanitizeDisplayItem(item) {
    if (!item || !item.role) return null;
    const at = item.at && typeof item.at === 'string' ? item.at.slice(0, 32) : null;
    const base = { role: item.role, at };

    if (item.role === 'user' && item.type === 'image') {
        return {
            ...base,
            type: 'image',
            hostedUrl: String(item.hostedUrl || '').slice(0, MAX_URL),
            note: String(item.note || '').slice(0, 500)
        };
    }

    if (item.role === 'user') {
        const out = {
            ...base,
            type: 'text',
            text: String(item.text || '').slice(0, MAX_TEXT),
            isVoice: !!item.isVoice
        };
        if (item.audioId) {
            out.audioId = String(item.audioId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
        }
        const speech = sanitizeSpeechAnalysis(item.speechAnalysis);
        if (speech) out.speechAnalysis = speech;
        return out;
    }

    if (item.role === 'assistant') {
        const out = {
            ...base,
            type: 'text',
            text: String(item.text || '').slice(0, MAX_TEXT)
        };
        const speech = sanitizeSpeechAnalysis(item.speechAnalysis);
        if (speech) out.speechAnalysis = speech;
        return out;
    }

    return null;
}

function sanitizeDisplay(display, maxItems) {
    if (!Array.isArray(display)) return [];
    return display
        .map(sanitizeDisplayItem)
        .filter(Boolean)
        .slice(-maxItems);
}

module.exports = { sanitizeDisplay, sanitizeSpeechAnalysis };
