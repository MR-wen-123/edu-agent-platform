const path = require('path');
const fs = require('fs');
const { extractPdfText } = require('./pdf-extract');
const { setKbProgress, clearKbProgress } = require('./ocr-progress');

function buildProcessingPlaceholder(originalName) {
    return `[处理中] 文件「${originalName}」已上传，正在提取文字 / OCR 识别，请稍候…`;
}

function finalizeKbContent(originalName, pdfExtractMeta) {
    const emptyPlaceholder = `[系统提示] 文件「${originalName}」已保存。已尝试文本提取与 OCR 识别，仍未获得可用正文（可能为加密 PDF、空白页或图片过于模糊）。请下载原文件查看，或用手动创建粘贴文本。`;
    let content = pdfExtractMeta.text || '';

    if (!content || !/\S/.test(content)) {
        if (pdfExtractMeta.error) {
            content = `[系统提示] 文件「${originalName}」已保存。OCR 处理失败：${pdfExtractMeta.error}。请下载原文件查看，或用手动创建粘贴文本。`;
        } else {
            content = emptyPlaceholder;
        }
    }

    const fileType = pdfExtractMeta.method === 'ocr' ? 'PDF(OCR)' : 'PDF';
    return { content, fileType, pdfExtractMeta };
}

async function processKbPdfAsync(kbId, deps) {
    const { readJSON, writeJSON, knowledgeFile, getKbStoredPath } = deps;
    const id = String(kbId);

    const onProgress = (p) => {
        setKbProgress(id, {
            status: 'processing',
            percent: p.percent ?? 0,
            phase: p.phase || 'processing',
            message: p.message || '处理中…',
            currentPage: p.currentPage || 0,
            totalPages: p.totalPages || 0
        });
    };

    try {
        onProgress({ percent: 0, phase: 'start', message: '开始处理 PDF…' });

        let knowledge = readJSON(knowledgeFile, []);
        const idx = knowledge.findIndex((k) => k.id === id);
        if (idx === -1) {
            throw new Error('知识库记录不存在');
        }

        const kb = knowledge[idx];
        const filePath = getKbStoredPath(kb);
        if (!filePath || !fs.existsSync(filePath)) {
            throw new Error('找不到原始 PDF 文件');
        }

        const originalName = kb.originalFileName || kb.name;
        const pdfExtractMeta = await extractPdfText(filePath, onProgress);
        const { content, fileType } = finalizeKbContent(originalName, pdfExtractMeta);

        knowledge = readJSON(knowledgeFile, []);
        const idx2 = knowledge.findIndex((k) => k.id === id);
        if (idx2 === -1) throw new Error('知识库记录不存在');

        knowledge[idx2] = {
            ...knowledge[idx2],
            fullContent: content,
            contentPreview: content.substring(0, 200) + (content.length > 200 ? '...' : ''),
            charCount: content.length,
            wordCount: content.replace(/\s+/g, '').length,
            fileType,
            processStatus: 'ready',
            updatedAt: new Date().toISOString()
        };
        writeJSON(knowledgeFile, knowledge);

        setKbProgress(id, {
            status: 'done',
            percent: 100,
            phase: 'done',
            message: '处理完成',
            extractMethod: pdfExtractMeta.method,
            ocrPages: pdfExtractMeta.ocrPages || 0,
            charCount: content.length
        });

        return knowledge[idx2];
    } catch (err) {
        console.error('PDF 异步处理失败:', err.message);
        setKbProgress(id, {
            status: 'error',
            percent: 0,
            phase: 'error',
            message: err.message || '处理失败'
        });

        try {
            let knowledge = readJSON(knowledgeFile, []);
            const idx = knowledge.findIndex((k) => k.id === id);
            if (idx !== -1) {
                knowledge[idx].processStatus = 'failed';
                knowledge[idx].updatedAt = new Date().toISOString();
                writeJSON(knowledgeFile, knowledge);
            }
        } catch (e) { /* ignore */ }

        throw err;
    }
}

module.exports = {
    buildProcessingPlaceholder,
    finalizeKbContent,
    processKbPdfAsync
};
