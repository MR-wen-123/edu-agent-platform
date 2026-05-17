const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { createWorker } = require('tesseract.js');
const { isTeachingToolAgent } = require('./agent-prompt');

const ALLOWED_MIME = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif'
};

const MAX_IMAGE_BYTES = parseInt(process.env.QUESTION_IMAGE_MAX_BYTES || String(20 * 1024 * 1024), 10);

function resolveImageMime(file) {
    const mime = (file && file.mimetype) || '';
    if (ALLOWED_MIME[mime]) return mime;
    const ext = path.extname(file.originalname || '').toLowerCase();
    const map = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.gif': 'image/gif'
    };
    return map[ext] || null;
}

function validateQuestionImageFile(file) {
    if (!file || !file.path) {
        return { ok: false, status: 400, message: '请上传题目图片' };
    }
    if (file.size > MAX_IMAGE_BYTES) {
        return { ok: false, status: 400, message: `图片大小不能超过 ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)}MB` };
    }
    const mime = resolveImageMime(file);
    if (!mime) {
        return { ok: false, status: 400, message: '仅支持 JPG、PNG、WEBP、GIF 格式图片' };
    }
    return { ok: true, mime };
}

function readImageBase64(filePath) {
    if (!filePath || !fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath).toString('base64');
}

/** 从图床或任意 URL 下载图片并转为 base64（供视觉模型使用） */
async function fetchImageAsBase64(imageUrl, tempDir) {
    const tmpPath = path.join(
        tempDir || path.join(__dirname, '..', 'data', 'uploads'),
        `dl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.img`
    );
    try {
        const res = await axios.get(imageUrl, {
            responseType: 'arraybuffer',
            timeout: parseInt(process.env.REMIT_DOWNLOAD_TIMEOUT_MS || '30000', 10),
            maxContentLength: MAX_IMAGE_BYTES,
            headers: { 'User-Agent': 'edu-agent-platform/1.0' }
        });
        const buf = Buffer.from(res.data);
        const mime = resolveImageMime({
            mimetype: res.headers['content-type'] || '',
            originalname: path.extname(new URL(imageUrl).pathname) || '.jpg'
        }) || 'image/jpeg';
        return { base64: buf.toString('base64'), mime };
    } catch (err) {
        console.error('下载题目图片失败:', err.message);
        return null;
    } finally {
        safeUnlink(tmpPath);
    }
}

async function ocrQuestionImageFromUrl(imageUrl, tempDir) {
    const tmpPath = path.join(
        tempDir || path.join(__dirname, '..', 'data', 'uploads'),
        `ocr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.img`
    );
    try {
        const res = await axios.get(imageUrl, {
            responseType: 'arraybuffer',
            timeout: parseInt(process.env.REMIT_DOWNLOAD_TIMEOUT_MS || '30000', 10),
            maxContentLength: MAX_IMAGE_BYTES
        });
        fs.writeFileSync(tmpPath, res.data);
        return await ocrQuestionImage(tmpPath);
    } catch (err) {
        console.error('从图床下载图片 OCR 失败:', err.message);
        return '';
    } finally {
        safeUnlink(tmpPath);
    }
}

async function ocrQuestionImage(filePath) {
    let worker;
    try {
        worker = await createWorker('chi_sim+eng', 1, { logger: () => {} });
        const buffer = fs.readFileSync(filePath);
        const { data: { text } } = await worker.recognize(buffer);
        return (text || '')
            .replace(/\r\n/g, '\n')
            .replace(/[ \t]+\n/g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    } catch (err) {
        console.error('题目图片 OCR 失败:', err.message);
        return '';
    } finally {
        if (worker) {
            try {
                await worker.terminate();
            } catch (e) {
                /* ignore */
            }
        }
    }
}

function buildVisionUserText(userText, ocrText) {
    const parts = [
        '请结合题目图片与下方 OCR 识别文字作答。若 OCR 与图片内容不一致，以图片为准。',
        '请分步骤讲解解题思路，并给出明确答案。'
    ];
    const note = (userText || '').trim();
    if (note) {
        parts.push(`【学生补充说明】\n${note}`);
    }
    if (ocrText) {
        parts.push(`【OCR 识别文字】\n${ocrText}`);
    } else {
        parts.push('【OCR 识别文字】\n（未识别到清晰文字，请主要依靠图片理解题目）');
    }
    return parts.join('\n\n');
}

function buildHistoryUserContent(userText, ocrText, imageUrl) {
    const note = (userText || '').trim();
    const lines = ['[学生上传了题目图片]'];
    if (imageUrl) {
        lines.push(`图床链接：${imageUrl}`);
    }
    if (note) lines.push(note);
    if (ocrText) {
        lines.push('');
        lines.push('【OCR 识别摘要】');
        lines.push(ocrText.length > 2000 ? ocrText.slice(0, 2000) + '\n…' : ocrText);
    }
    return lines.join('\n');
}

function safeUnlink(filePath) {
    if (filePath && fs.existsSync(filePath)) {
        try {
            fs.unlinkSync(filePath);
        } catch (e) {
            console.warn('删除临时图片失败:', e.message);
        }
    }
}

module.exports = {
    ALLOWED_MIME,
    MAX_IMAGE_BYTES,
    isTeachingToolAgent,
    resolveImageMime,
    validateQuestionImageFile,
    readImageBase64,
    fetchImageAsBase64,
    ocrQuestionImage,
    ocrQuestionImageFromUrl,
    buildVisionUserText,
    buildHistoryUserContent,
    safeUnlink
};
