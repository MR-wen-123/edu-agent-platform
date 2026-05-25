/**
 * 学习周报 PDF 中文字体：优先使用项目内缓存，其次系统 .ttf/.otf
 */

const fs = require('fs');
const path = require('path');

const BUNDLED_FONT = path.join(__dirname, '..', 'assets', 'fonts', 'NotoSansSC-Regular.ttf');

const SYSTEM_CANDIDATES = [
    process.env.REPORT_PDF_FONT,
    'C:\\Windows\\Fonts\\simhei.ttf',
    'C:\\Windows\\Fonts\\Deng.ttf',
    'C:\\Windows\\Fonts\\STXIHEI.TTF',
    'C:\\Windows\\Fonts\\simkai.ttf',
    'C:\\Windows\\Fonts\\arialuni.ttf',
    '/usr/share/fonts/truetype/noto/NotoSansSC-Regular.ttf',
    '/usr/share/fonts/opentype/noto/NotoSansSC-Regular.otf',
    '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttf',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.otf',
    '/usr/share/fonts/truetype/wqy/wqy-microhei.ttf'
].filter(Boolean);

function isUsableFontFile(filePath) {
    if (!filePath || !fs.existsSync(filePath)) return false;
    const ext = path.extname(filePath).toLowerCase();
    if (ext !== '.ttf' && ext !== '.otf') {
        if (ext === '.ttc') {
            console.warn(
                '[report-font] 跳过 .ttc 字体（PDFKit 不兼容）:',
                filePath,
                '请设置 REPORT_PDF_FONT 为 .ttf/.otf，或运行 npm run setup:report-font'
            );
        }
        return false;
    }
    try {
        return fs.statSync(filePath).size > 10000;
    } catch {
        return false;
    }
}

function findSystemFont() {
    for (const candidate of SYSTEM_CANDIDATES) {
        if (isUsableFontFile(candidate)) return candidate;
    }
    return null;
}

/** 将系统字体复制到 assets/fonts，便于 Linux 容器在首次 Windows 部署后复用，或本地无 env 时自动配置 */
function ensureBundledFont() {
    if (isUsableFontFile(BUNDLED_FONT)) return BUNDLED_FONT;

    const source = findSystemFont();
    if (!source) return null;

    try {
        fs.mkdirSync(path.dirname(BUNDLED_FONT), { recursive: true });
        fs.copyFileSync(source, BUNDLED_FONT);
        console.log('[report-font] 已缓存中文字体:', source, '->', BUNDLED_FONT);
        return BUNDLED_FONT;
    } catch (err) {
        console.warn('[report-font] 缓存字体失败:', err.message);
        return source;
    }
}

function resolveChineseFont() {
    if (isUsableFontFile(BUNDLED_FONT)) return BUNDLED_FONT;
    const bundled = ensureBundledFont();
    if (bundled) return bundled;
    return findSystemFont();
}

const FONT_SETUP_HINT =
    '未找到可用的中文字体（.ttf/.otf）。请在服务器安装 Noto 字体，或在 .env 设置 REPORT_PDF_FONT，或运行：npm run setup:report-font';

module.exports = {
    BUNDLED_FONT,
    ensureBundledFont,
    resolveChineseFont,
    FONT_SETUP_HINT
};
