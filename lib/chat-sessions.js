/**
 * 学生与智能体的多轮对话持久化（JSON 文件）
 */

const { sanitizeDisplay } = require('./chat-display');

const MAX_MESSAGES = parseInt(process.env.CHAT_SESSION_MAX_MESSAGES || '200', 10);
const MAX_DISPLAY = parseInt(process.env.CHAT_SESSION_MAX_DISPLAY || '200', 10);

function createChatSessions(deps) {
    const { readJSON, writeJSON, dataDir, path, fs } = deps;
    const sessionsFile = path.join(dataDir, 'chat-sessions.json');

    function loadStore() {
        try {
            if (!fs.existsSync(sessionsFile)) {
                return { sessions: {} };
            }
            return readJSON(sessionsFile, { sessions: {} });
        } catch (err) {
            console.error('读取对话记录失败:', err.message);
            return { sessions: {} };
        }
    }

    function saveStore(store) {
        writeJSON(sessionsFile, store);
    }

    function sessionKey(userId, agentId) {
        return `${String(userId)}:${String(agentId)}`;
    }

    function sanitizeMessages(messages) {
        if (!Array.isArray(messages)) return [];
        return messages
            .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
            .map((m) => ({ role: m.role, content: m.content }))
            .slice(-MAX_MESSAGES);
    }

    function sanitizeDisplayLog(display) {
        return sanitizeDisplay(display, MAX_DISPLAY);
    }

    function getSession(userId, agentId) {
        const store = loadStore();
        const key = sessionKey(userId, agentId);
        const session = store.sessions[key];
        if (!session) return null;
        return {
            userId: session.userId,
            agentId: session.agentId,
            updatedAt: session.updatedAt,
            messages: sanitizeMessages(session.messages),
            display: sanitizeDisplayLog(session.display)
        };
    }

    function saveSession(userId, agentId, payload) {
        const store = loadStore();
        const key = sessionKey(userId, agentId);
        store.sessions[key] = {
            userId: String(userId),
            agentId: String(agentId),
            updatedAt: new Date().toISOString(),
            messages: sanitizeMessages(payload.messages),
            display: sanitizeDisplayLog(payload.display)
        };
        saveStore(store);
        return store.sessions[key];
    }

    function clearSession(userId, agentId) {
        const store = loadStore();
        const key = sessionKey(userId, agentId);
        if (store.sessions[key]) {
            delete store.sessions[key];
            saveStore(store);
            return true;
        }
        return false;
    }

    function listSessionsForUser(userId) {
        const store = loadStore();
        const prefix = `${String(userId)}:`;
        return Object.values(store.sessions)
            .filter((s) => sessionKey(s.userId, s.agentId).startsWith(prefix))
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    }

    function clearAllForUser(userId) {
        const store = loadStore();
        const prefix = `${String(userId)}:`;
        let removed = 0;
        Object.keys(store.sessions).forEach((key) => {
            if (key.startsWith(prefix)) {
                delete store.sessions[key];
                removed++;
            }
        });
        if (removed) saveStore(store);
        return removed;
    }

    return {
        getSession,
        saveSession,
        clearSession,
        listSessionsForUser,
        clearAllForUser
    };
}

module.exports = { createChatSessions };
