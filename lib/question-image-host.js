const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_HOST_ORDER = 'remit,smms,imgbb,public';
const HOST_ORDER = (process.env.QUESTION_IMAGE_HOSTS || DEFAULT_HOST_ORDER)
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

const ALLOWED_HOSTS = (process.env.QUESTION_IMAGE_ALLOWED_HOSTS ||
    'sm.ms,s02.mxito.cn,s03.mxito.cn,img.remit.ee,remit.ee,i.ibb.co,ibb.co')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

const PUBLIC_APP_URL = (process.env.PUBLIC_APP_URL || '').replace(/\/$/, '');
const PUBLIC_UPLOAD_DIR = process.env.QUESTION_PUBLIC_UPLOAD_DIR
    ? path.resolve(process.env.QUESTION_PUBLIC_UPLOAD_DIR)
    : path.join(__dirname, '..', 'data', 'public-uploads');

function ensurePublicUploadDir() {
    if (!fs.existsSync(PUBLIC_UPLOAD_DIR)) {
        fs.mkdirSync(PUBLIC_UPLOAD_DIR, { recursive: true });
    }
}

function toHttpsUrl(url) {
    if (!url || typeof url !== 'string') return null;
    return url.trim().replace(/^http:\/\//i, 'https://');
}

function validateHostedImageUrl(url) {
    if (!url || typeof url !== 'string') {
        return { ok: false, status: 400, message: '请提供图片 HTTPS 链接' };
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
    const allowed = ALLOWED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
    if (!allowed) {
        return {
            ok: false,
            status: 400,
            message: '请使用已配置的图床 HTTPS 链接（如 SM.MS、img.remit.ee）'
        };
    }
    return { ok: true, url: toHttpsUrl(parsed.href) };
}

async function verifyImageUrlReachable(imageUrl) {
    try {
        const res = await axios.head(imageUrl, {
            timeout: parseInt(process.env.QUESTION_IMAGE_VERIFY_TIMEOUT_MS || '15000', 10),
            maxRedirects: 5,
            validateStatus: (s) => s >= 200 && s < 400
        });
        return res.status >= 200 && res.status < 400;
    } catch (e) {
        try {
            const res = await axios.get(imageUrl, {
                responseType: 'stream',
                timeout: 15000,
                maxRedirects: 5,
                validateStatus: (s) => s >= 200 && s < 400
            });
            if (res.data && res.data.destroy) res.data.destroy();
            return true;
        } catch (err) {
            console.warn('图床链接不可访问:', imageUrl, err.message);
            return false;
        }
    }
}

/** SM.MS 免费图床（需在 https://sm.ms 获取 API Token → SMMS_TOKEN） */
async function uploadToSmms(filePath, originalName, mimeType) {
    const token = process.env.SMMS_TOKEN;
    if (!token) {
        throw new Error('未配置 SMMS_TOKEN，请到 https://sm.ms/user/configuration 获取后写入 .env');
    }
    const form = new FormData();
    form.append('smfile', fs.createReadStream(filePath), {
        filename: originalName || 'question.jpg',
        contentType: mimeType || 'image/jpeg'
    });
    form.append('format', 'json');

    const response = await axios.post(
        process.env.SMMS_UPLOAD_URL || 'https://sm.ms/api/v2/upload',
        form,
        {
            headers: {
                ...form.getHeaders(),
                Authorization: token
            },
            maxBodyLength: Infinity,
            timeout: parseInt(process.env.SMMS_UPLOAD_TIMEOUT_MS || '60000', 10),
            validateStatus: () => true
        }
    );

    const data = response.data;
    if (!data || !data.success || !data.data || !data.data.url) {
        const msg = (data && data.message) || 'SM.MS 图床上传失败';
        throw new Error(msg);
    }
    return toHttpsUrl(data.data.url);
}

/** img.remit.ee */
async function uploadToRemit(filePath, originalName, mimeType) {
    const base = (process.env.REMIT_BASE_URL || 'https://img.remit.ee').replace(/\/$/, '');
    const uploadUrl = process.env.REMIT_UPLOAD_URL || `${base}/api/upload`;

    const buildForm = () => {
        const form = new FormData();
        form.append('file', fs.createReadStream(filePath), {
            filename: originalName || 'question.jpg',
            contentType: mimeType || 'image/jpeg'
        });
        return form;
    };

    let response;
    let lastErr;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const form = buildForm();
            response = await axios.post(uploadUrl, form, {
                headers: {
                    ...form.getHeaders(),
                    Origin: base,
                    Referer: `${base}/zh-CN`,
                    'User-Agent': 'edu-agent-platform/1.0'
                },
                maxBodyLength: Infinity,
                timeout: parseInt(process.env.REMIT_UPLOAD_TIMEOUT_MS || '60000', 10),
                validateStatus: () => true
            });
            if (response.status >= 500 || response.status === 525) {
                throw new Error(`图床服务异常 (${response.status})`);
            }
            break;
        } catch (err) {
            lastErr = err;
            if (attempt === 0) await new Promise((r) => setTimeout(r, 800));
        }
    }
    if (!response) throw lastErr || new Error('remit.ee 图床上传失败');

    const data = response.data;
    if (!data || !data.success || !data.url) {
        throw new Error((data && (data.message || data.error)) || 'remit.ee 图床上传失败');
    }
    const rel = data.url;
    if (/^https?:\/\//i.test(rel)) return toHttpsUrl(rel);
    return `${base}${rel.startsWith('/') ? rel : `/${rel}`}`;
}

/** ImgBB（可选 IMGBB_API_KEY） */
async function uploadToImgbb(filePath) {
    const key = process.env.IMGBB_API_KEY;
    if (!key) {
        throw new Error('未配置 IMGBB_API_KEY');
    }
    const buffer = fs.readFileSync(filePath);
    const form = new URLSearchParams();
    form.append('image', buffer.toString('base64'));

    const response = await axios.post(
        `https://api.imgbb.com/1/upload?key=${encodeURIComponent(key)}`,
        form.toString(),
        {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 60000,
            validateStatus: () => true
        }
    );
    const data = response.data;
    if (!data || !data.success || !data.data || !data.data.url) {
        throw new Error((data && data.error && data.error.message) || 'ImgBB 上传失败');
    }
    return toHttpsUrl(data.data.url);
}

/** 部署到公网域名时：本机静态目录 + PUBLIC_APP_URL */
async function uploadToPublicStatic(filePath, originalName, mimeType) {
    if (!PUBLIC_APP_URL) {
        throw new Error('未配置 PUBLIC_APP_URL，无法生成本站公网图片链接');
    }
    ensurePublicUploadDir();
    const ext = path.extname(originalName || '') || '.jpg';
    const name = `q-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const dest = path.join(PUBLIC_UPLOAD_DIR, name);
    fs.copyFileSync(filePath, dest);
    return `${PUBLIC_APP_URL}/public-uploads/${name}`;
}

const PROVIDERS = {
    smms: uploadToSmms,
    remit: uploadToRemit,
    imgbb: uploadToImgbb,
    public: uploadToPublicStatic
};

/**
 * 按 QUESTION_IMAGE_HOSTS 顺序尝试上传，返回智谱视觉可用的 HTTPS 链接
 */
async function uploadQuestionImageToHost(filePath, originalName, mimeType) {
    const errors = [];
    const order = HOST_ORDER.length ? HOST_ORDER : DEFAULT_HOST_ORDER.split(',');

    for (const name of order) {
        const fn = PROVIDERS[name];
        if (!fn) continue;
        try {
            const url = await fn(filePath, originalName, mimeType);
            if (!url) continue;
            const reachable = await verifyImageUrlReachable(url);
            if (!reachable) {
                throw new Error('图床链接无法公网访问，智谱视觉模型无法拉取');
            }
            console.log(`[question-image] 图床上传成功 (${name}):`, url);
            return { url, provider: name };
        } catch (err) {
            console.warn(`[question-image] 图床 ${name} 失败:`, err.message);
            errors.push(`${name}: ${err.message}`);
        }
    }

    throw new Error(
        '所有图床均上传失败。建议：1) 在 .env 配置 SMMS_TOKEN（https://sm.ms 免费注册）；'
        + '2) 或配置 IMGBB_API_KEY；3) 部署时设置 PUBLIC_APP_URL。\n'
        + errors.join('；')
    );
}

module.exports = {
    HOST_ORDER,
    PUBLIC_UPLOAD_DIR,
    ensurePublicUploadDir,
    validateHostedImageUrl,
    verifyImageUrlReachable,
    uploadQuestionImageToHost,
    uploadToSmms,
    uploadToRemit,
    uploadToImgbb,
    uploadToPublicStatic
};
