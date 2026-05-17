/**
 * 学生语音输入录音本地存储（供历史回听）
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MAX_BYTES = parseInt(process.env.VOICE_RECORDING_MAX_BYTES || String(5 * 1024 * 1024), 10);

function createVoiceRecordings(deps) {
    const { dataDir, fs: fsMod } = deps;
    const rootDir = path.join(dataDir, 'voice-recordings');

    function ensureRoot() {
        if (!fsMod.existsSync(rootDir)) {
            fsMod.mkdirSync(rootDir, { recursive: true });
        }
    }

    function userDir(userId) {
        return path.join(rootDir, String(userId));
    }

    function metaPath(userId, recordingId) {
        return path.join(userDir(userId), `${recordingId}.json`);
    }

    function safeId(recordingId) {
        return String(recordingId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    }

    function saveRecording(userId, agentId, buffer, mimeType) {
        if (!buffer || !buffer.length) {
            throw new Error('录音为空');
        }
        if (buffer.length > MAX_BYTES) {
            throw new Error('录音文件过大');
        }
        ensureRoot();
        const uid = String(userId);
        const dir = userDir(uid);
        if (!fsMod.existsSync(dir)) fsMod.mkdirSync(dir, { recursive: true });

        const recordingId = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
        const ext = mimeType && /ogg/i.test(mimeType) ? 'ogg' : 'webm';
        const filename = `${recordingId}.${ext}`;
        const filePath = path.join(dir, filename);

        fsMod.writeFileSync(filePath, buffer);
        const meta = {
            id: recordingId,
            userId: uid,
            agentId: String(agentId || ''),
            filename,
            mimeType: mimeType || 'audio/webm',
            size: buffer.length,
            createdAt: new Date().toISOString()
        };
        fsMod.writeFileSync(metaPath(uid, recordingId), JSON.stringify(meta, null, 2), 'utf8');
        return { recordingId, filename, mimeType: meta.mimeType };
    }

    function getRecordingMeta(userId, recordingId) {
        const id = safeId(recordingId);
        if (!id) return null;
        const mp = metaPath(userId, id);
        if (!fsMod.existsSync(mp)) return null;
        try {
            const meta = JSON.parse(fsMod.readFileSync(mp, 'utf8'));
            if (String(meta.userId) !== String(userId)) return null;
            return meta;
        } catch {
            return null;
        }
    }

    function getRecordingFilePath(userId, recordingId) {
        const meta = getRecordingMeta(userId, recordingId);
        if (!meta) return null;
        const filePath = path.join(userDir(userId), meta.filename);
        if (!fsMod.existsSync(filePath)) return null;
        const resolved = path.resolve(filePath);
        const base = path.resolve(userDir(userId));
        if (!resolved.startsWith(base)) return null;
        return { meta, filePath: resolved };
    }

    function deleteRecordingsForAgent(userId, agentId) {
        const dir = userDir(userId);
        if (!fsMod.existsSync(dir)) return 0;
        let removed = 0;
        const files = fsMod.readdirSync(dir);
        files.forEach((name) => {
            if (!name.endsWith('.json')) return;
            try {
                const meta = JSON.parse(fsMod.readFileSync(path.join(dir, name), 'utf8'));
                if (String(meta.agentId) !== String(agentId)) return;
                const audioFile = path.join(dir, meta.filename);
                if (fsMod.existsSync(audioFile)) fsMod.unlinkSync(audioFile);
                fsMod.unlinkSync(path.join(dir, name));
                removed++;
            } catch {
                /* ignore */
            }
        });
        return removed;
    }

    function deleteAllForUser(userId) {
        const dir = userDir(userId);
        if (!fsMod.existsSync(dir)) return 0;
        const files = fsMod.readdirSync(dir);
        files.forEach((name) => {
            try {
                fsMod.unlinkSync(path.join(dir, name));
            } catch {
                /* ignore */
            }
        });
        try {
            fsMod.rmdirSync(dir);
        } catch {
            /* ignore */
        }
        return files.length;
    }

    return {
        saveRecording,
        getRecordingMeta,
        getRecordingFilePath,
        deleteRecordingsForAgent,
        deleteAllForUser,
        safeId
    };
}

module.exports = { createVoiceRecordings, MAX_BYTES };
