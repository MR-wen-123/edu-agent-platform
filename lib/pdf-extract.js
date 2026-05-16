const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const pdfParse = require('pdf-parse');
const { createCanvas } = require('@napi-rs/canvas');
const { createWorker } = require('tesseract.js');

const MIN_TEXT_CHARS = parseInt(process.env.PDF_MIN_TEXT_CHARS || '80', 10);
const MAX_OCR_PAGES = parseInt(process.env.PDF_OCR_MAX_PAGES || '20', 10);
const OCR_ENABLED = process.env.PDF_OCR_ENABLED !== 'false';
const OCR_SCALE = parseFloat(process.env.PDF_OCR_SCALE || '2.5');

let pdfjsLib = null;

function report(onProgress, data) {
    if (typeof onProgress === 'function') {
        onProgress(data);
    }
}

function toFileUrl(filePath) {
    return pathToFileURL(path.resolve(filePath)).href;
}

function getPdfjs() {
    if (!pdfjsLib) {
        pdfjsLib = require('pdfjs-dist/legacy/build/pdf.mjs');
        const workerPath = path.join(
            __dirname,
            '..',
            'node_modules',
            'pdfjs-dist',
            'legacy',
            'build',
            'pdf.worker.mjs'
        );
        if (fs.existsSync(workerPath)) {
            pdfjsLib.GlobalWorkerOptions.workerSrc = toFileUrl(workerPath);
        } else {
            console.warn('未找到 pdf.worker.mjs，OCR 可能失败');
        }
    }
    return pdfjsLib;
}

async function loadPdfDocument(pdfjs, buffer) {
    const data = new Uint8Array(buffer);
    const fontsDir = path.join(__dirname, '..', 'node_modules', 'pdfjs-dist', 'standard_fonts');
    const baseOpts = { data, useSystemFonts: true };

    if (fs.existsSync(fontsDir)) {
        baseOpts.standardFontDataUrl = toFileUrl(fontsDir).replace(/\/?$/, '/');
    }

    try {
        return await pdfjs.getDocument(baseOpts).promise;
    } catch (err) {
        console.warn('PDF 加载重试（禁用字体面）:', err.message);
        return await pdfjs.getDocument({
            data,
            useSystemFonts: true,
            disableFontFace: true
        }).promise;
    }
}

class NodeCanvasFactory {
    create(width, height) {
        const w = Math.min(Math.ceil(width), 4096);
        const h = Math.min(Math.ceil(height), 4096);
        const canvas = createCanvas(w, h);
        const context = canvas.getContext('2d');
        return { canvas, context };
    }
    reset(canvasAndContext, width, height) {
        const w = Math.min(Math.ceil(width), 4096);
        const h = Math.min(Math.ceil(height), 4096);
        canvasAndContext.canvas.width = w;
        canvasAndContext.canvas.height = h;
    }
    destroy(canvasAndContext) {
        canvasAndContext.canvas.width = 0;
        canvasAndContext.canvas.height = 0;
    }
}

function normalizeText(text) {
    if (!text) return '';
    return text
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

async function ocrPdfPages(buffer, onProgress) {
    const pdfjs = getPdfjs();
    const canvasFactory = new NodeCanvasFactory();
    let doc;

    report(onProgress, {
        phase: 'ocr_load',
        percent: 12,
        message: '正在加载 PDF 页面…'
    });

    try {
        doc = await loadPdfDocument(pdfjs, buffer);
    } catch (err) {
        console.error('PDF 加载失败:', err.message);
        return { text: '', pages: 0, error: err.message };
    }

    const pageCount = Math.min(doc.numPages, MAX_OCR_PAGES);
    const total = pageCount;
    console.log(`开始 OCR，共 ${pageCount}/${doc.numPages} 页（scale=${OCR_SCALE}）...`);

    report(onProgress, {
        phase: 'ocr_engine',
        percent: 15,
        message: '正在加载 OCR 引擎（首次较慢）…',
        currentPage: 0,
        totalPages: total
    });

    let worker;
    try {
        worker = await createWorker('chi_sim+eng', 1, {
            logger: () => {}
        });
    } catch (err) {
        console.error('Tesseract 初始化失败:', err.message);
        await doc.destroy();
        return { text: '', pages: 0, error: err.message };
    }

    const parts = [];
    try {
        for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
            const pagePercent = 15 + Math.round(((pageNum - 1) / total) * 80);
            report(onProgress, {
                phase: 'ocr',
                percent: pagePercent,
                message: `正在 OCR 识别第 ${pageNum}/${total} 页…`,
                currentPage: pageNum,
                totalPages: total
            });

            let page;
            try {
                page = await doc.getPage(pageNum);
                const viewport = page.getViewport({ scale: OCR_SCALE });
                const canvasAndContext = canvasFactory.create(viewport.width, viewport.height);

                try {
                    const renderTask = page.render({
                        canvasContext: canvasAndContext.context,
                        viewport,
                        canvasFactory
                    });
                    await renderTask.promise;

                    const pngBuffer = await canvasAndContext.canvas.encode('png');
                    const { data: { text } } = await worker.recognize(pngBuffer);
                    const cleaned = (text || '').trim();
                    if (cleaned) {
                        parts.push(`--- 第 ${pageNum} 页 ---\n${cleaned}`);
                    }
                } finally {
                    canvasFactory.destroy(canvasAndContext);
                }
            } catch (pageErr) {
                console.error(`  第 ${pageNum} 页处理失败:`, pageErr.message);
            } finally {
                if (page) page.cleanup();
            }
        }
    } finally {
        await worker.terminate();
        await doc.destroy();
    }

    report(onProgress, {
        phase: 'ocr_done',
        percent: 96,
        message: 'OCR 识别完成，正在整理文本…',
        currentPage: total,
        totalPages: total
    });

    return { text: parts.join('\n\n'), pages: pageCount };
}

/**
 * 从 PDF 提取文本：先 pdf-parse，文本不足时对扫描版做 OCR
 * @param {string} filePath
 * @param {(p: object) => void} [onProgress]
 */
async function extractPdfText(filePath, onProgress) {
    const buffer = fs.readFileSync(filePath);
    let text = '';
    let method = 'pdf-parse';

    report(onProgress, {
        phase: 'parse',
        percent: 5,
        message: '正在提取 PDF 文本层…'
    });

    try {
        const pdfData = await pdfParse(buffer);
        text = normalizeText(pdfData.text || '');
    } catch (err) {
        console.log('pdf-parse 解析失败:', err.message);
        text = '';
    }

    if (text.length >= MIN_TEXT_CHARS) {
        report(onProgress, {
            phase: 'done',
            percent: 100,
            message: '已从 PDF 文本层提取完成'
        });
        return { text, method, ocrPages: 0 };
    }

    if (!OCR_ENABLED) {
        return { text, method: 'pdf-parse-only', ocrPages: 0 };
    }

    console.log(`PDF 可提取文字过少（${text.length} 字），尝试 OCR 识别扫描版...`);
    report(onProgress, {
        phase: 'ocr_start',
        percent: 10,
        message: '文本层过少，开始 OCR 扫描版识别…'
    });

    const ocr = await ocrPdfPages(buffer, onProgress);
    if (ocr.text && /\S/.test(ocr.text)) {
        const merged = text ? `${text}\n\n${ocr.text}` : ocr.text;
        report(onProgress, {
            phase: 'done',
            percent: 100,
            message: 'OCR 识别完成'
        });
        return { text: normalizeText(merged), method: 'ocr', ocrPages: ocr.pages };
    }

    const failReason = ocr.error || '未识别到文字';
    console.error('PDF OCR 未获得正文:', failReason);
    return { text, method: 'failed', ocrPages: 0, error: failReason };
}

module.exports = { extractPdfText };
