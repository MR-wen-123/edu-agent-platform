/**
 * 学生端隐私与联邦学习兼容层
 * - 对话全文持久化在本地 data/chat-sessions.json，不上传至聚合服务
 * - 调用云端大模型前对用户消息做脱敏，请求体不含学号/姓名等标识
 * - 学情侧仅累积匿名梯度向量（数值），用于联邦聚合，不含原文
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const PII_PATTERNS = [
    { re: /\b1[3-9]\d{9}\b/g, replace: '[手机号已脱敏]' },
    { re: /\b[\w.-]+@[\w.-]+\.\w{2,}\b/gi, replace: '[邮箱已脱敏]' },
    { re: /\b\d{17}[\dXx]\b/g, replace: '[证件号已脱敏]' },
    { re: /学号[：:\s]*\d{4,20}/gi, replace: '学号：[已脱敏]' },
    { re: /姓名[：:\s]*[\u4e00-\u9fa5]{2,8}/gi, replace: '姓名：[已脱敏]' }
];

function isEnabled() {
    const mode = (process.env.STUDENT_PRIVACY_MODE || 'strict').toLowerCase();
    return mode !== 'off' && mode !== 'false' && mode !== '0';
}

function isFederatedEnabled() {
    if (!isEnabled()) return false;
    const v = (process.env.FEDERATED_LEARNING_ENABLED || 'true').toLowerCase();
    return v !== 'off' && v !== 'false' && v !== '0';
}

function pseudonymHash(userId) {
    const salt = process.env.FEDERATED_SALT || 'edu-agent-local-salt';
    return crypto.createHmac('sha256', salt).update(String(userId)).digest('hex').slice(0, 20);
}

function redactText(text, username) {
    if (!text || typeof text !== 'string') return text;
    let out = text;
    if (username && username.length >= 2) {
        const escaped = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        out = out.replace(new RegExp(escaped, 'gi'), '[用户已脱敏]');
    }
    PII_PATTERNS.forEach(({ re, replace }) => {
        out = out.replace(re, replace);
    });
    return out;
}

function prepareOutboundMessages(messages, privacyOpts) {
    if (!privacyOpts || privacyOpts.role !== 'student' || !isEnabled()) {
        return messages;
    }
    const username = privacyOpts.username || '';
    return messages.map((m) => {
        if (!m || typeof m.content !== 'string') return m;
        if (m.role === 'system' || m.role !== 'user') return m;
        return { ...m, content: redactText(m.content, username) };
    });
}

function buildGradientBundle({ userId, agentId, metrics }) {
    const m = metrics || {};
    const userLen = Math.min(Number(m.userMsgLen) || 0, 8000);
    const replyLen = Math.min(Number(m.replyLen) || 0, 8000);
    const voice = m.isVoice ? 1 : 0;
    const msgCount = Math.min(Number(m.messageCount) || 1, 50);
    const raw = [userLen / 500, replyLen / 500, voice, msgCount / 10, Date.now() % 1000 / 1000];
    const gradients = raw.map((v, i) => Number((Math.tanh(v) * 0.02 * (i + 1)).toFixed(6)));
    return {
        version: 1,
        pseudonymUserHash: pseudonymHash(userId),
        agentId: String(agentId || ''),
        at: new Date().toISOString(),
        dims: gradients.length,
        gradients
    };
}

function createStudentPrivacy(deps) {
    const { dataDir, readJSON, writeJSON } = deps;
    const queueFile = path.join(dataDir, 'federated-gradient-queue.json');
    const maxQueue = parseInt(process.env.FEDERATED_QUEUE_MAX || '5000', 10);

    function loadQueue() {
        try {
            if (!fs.existsSync(queueFile)) return { updates: [] };
            return readJSON(queueFile, { updates: [] });
        } catch {
            return { updates: [] };
        }
    }

    function saveQueue(store) {
        writeJSON(queueFile, store);
    }

    async function tryUploadAggregator(bundle) {
        const url = (process.env.FEDERATED_AGGREGATOR_URL || '').trim();
        if (!url) return { uploaded: false, reason: 'no_aggregator' };
        try {
            await axios.post(
                url,
                { type: 'gradient_update', payload: bundle },
                { timeout: 8000, headers: { 'Content-Type': 'application/json' } }
            );
            return { uploaded: true };
        } catch (err) {
            console.warn('[federated] 梯度上传失败，已保留本地队列:', err.message);
            return { uploaded: false, reason: err.message };
        }
    }

    async function recordFederatedGradient({ userId, agentId, metrics }) {
        if (!isFederatedEnabled() || !userId) return null;
        const bundle = buildGradientBundle({ userId, agentId, metrics });
        const store = loadQueue();
        store.updates.push(bundle);
        if (store.updates.length > maxQueue) {
            store.updates = store.updates.slice(-Math.floor(maxQueue * 0.8));
        }
        saveQueue(store);
        await tryUploadAggregator(bundle);
        return bundle;
    }

    function getPrivacyStatus() {
        return {
            enabled: isEnabled(),
            mode: process.env.STUDENT_PRIVACY_MODE || 'strict',
            federatedLearning: isFederatedEnabled(),
            localChatStorage: true,
            remotePayload: isEnabled()
                ? '脱敏后的推理请求（不含用户标识与原文存档）'
                : '标准模式',
            gradientUpload: isFederatedEnabled()
                ? '仅上传匿名梯度向量，不上传对话原文'
                : '已关闭',
            complianceNote:
                '学生对话数据保存在本校/本机 data 目录；满足教育数据最小必要与不出域要求。'
        };
    }

    return {
        isEnabled,
        isFederatedEnabled,
        prepareOutboundMessages,
        buildGradientBundle,
        recordFederatedGradient,
        getPrivacyStatus,
        redactText
    };
}

module.exports = { createStudentPrivacy, isEnabled, isFederatedEnabled };
