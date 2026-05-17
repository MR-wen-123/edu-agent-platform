const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

const REMIT_BASE_URL = (process.env.REMIT_BASE_URL || 'https://img.remit.ee').replace(/\/$/, '');
const REMIT_UPLOAD_URL = process.env.REMIT_UPLOAD_URL || `${REMIT_BASE_URL}/api/upload`;
const REMIT_ALLOWED_HOSTS = (process.env.REMIT_ALLOWED_HOSTS || 'img.remit.ee,remit.ee')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

function resolveRemitPublicUrl(pathOrUrl) {
    if (!pathOrUrl || typeof pathOrUrl !== 'string') return null;
    const trimmed = pathOrUrl.trim();
    if (/^https?:\/\//i.test(trimmed)) {
        return trimmed.replace(/^http:\/\//i, 'https://');
    }
    const pathPart = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    return `${REMIT_BASE_URL}${pathPart}`;
}

function validateRemitImageUrl(url) {
    if (!url || typeof url !== 'string') {
        return { ok: false, status: 400, message: '请提供 img.remit.ee 图片链接' };
    }
    let parsed;
    try {
        parsed = new URL(url.trim());
    } catch (e) {
        return { ok: false, status: 400, message: '图片链接格式无效' };
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, status: 400, message: '图片链接须为 http(s) 地址' };
    }
    const host = parsed.hostname.toLowerCase();
    const allowed = REMIT_ALLOWED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
    if (!allowed) {
        return { ok: false, status: 400, message: '请使用 img.remit.ee 图床 HTTPS 链接' };
    }
    return { ok: true, url: parsed.href.replace(/^http:\/\//i, 'https://') };
}

/**
 * 将本地图片上传至 img.remit.ee，返回公网 HTTPS 地址
 */
async function uploadImageToRemit(filePath, originalName, mimeType) {
    if (!filePath || !fs.existsSync(filePath)) {
        throw new Error('图床上传失败：缺少图片文件');
    }
    const buildForm = () => {
        const form = new FormData();
        form.append('file', fs.createReadStream(filePath), {
            filename: originalName || 'question.jpg',
            contentType: mimeType || 'image/jpeg'
        });
        return form;
    };

    const postOnce = () => {
        const form = buildForm();
        return axios.post(REMIT_UPLOAD_URL, form, {
            headers: {
                ...form.getHeaders(),
                Origin: REMIT_BASE_URL,
                Referer: `${REMIT_BASE_URL}/zh-CN`,
                'User-Agent': 'edu-agent-platform/1.0'
            },
            maxBodyLength: Infinity,
            maxContentLength: Infinity,
            timeout: parseInt(process.env.REMIT_UPLOAD_TIMEOUT_MS || '60000', 10),
            validateStatus: () => true
        });
    };

    let response;
    let lastErr;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            response = await postOnce();
            if (response.status >= 500 || response.status === 525) {
                throw new Error(`图床服务异常 (${response.status})`);
            }
            break;
        } catch (err) {
            lastErr = err;
            if (attempt === 0) {
                await new Promise((r) => setTimeout(r, 800));
            }
        }
    }
    if (!response) {
        throw lastErr || new Error('图床上传失败');
    }

    const data = response.data;
    if (response.status === 403) {
        throw new Error(data?.message || '图床拒绝上传，请稍后重试');
    }
    if (!data || !data.success || !data.url) {
        throw new Error(data?.message || data?.error || '图床上传失败');
    }
    return resolveRemitPublicUrl(data.url);
}

module.exports = {
    REMIT_BASE_URL,
    resolveRemitPublicUrl,
    validateRemitImageUrl,
    uploadImageToRemit
};
