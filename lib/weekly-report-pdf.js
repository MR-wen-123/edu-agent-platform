/**
 * 学习周报 PDF 导出
 * 注意：PDFKit 对 .ttc 字体集支持不佳，优先使用 .ttf（如 simhei.ttf）
 */

const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const TTF_CANDIDATES = [
    process.env.REPORT_PDF_FONT,
    'C:\\Windows\\Fonts\\simhei.ttf',
    'C:\\Windows\\Fonts\\Deng.ttf',
    'C:\\Windows\\Fonts\\STXIHEI.TTF',
    'C:\\Windows\\Fonts\\simkai.ttf',
    'C:\\Windows\\Fonts\\arialuni.ttf',
    '/usr/share/fonts/truetype/noto/NotoSansSC-Regular.ttf',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttf'
].filter(Boolean);

function resolveChineseFont() {
    for (const p of TTF_CANDIDATES) {
        if (!p || !fs.existsSync(p)) continue;
        const ext = path.extname(p).toLowerCase();
        if (ext === '.ttf' || ext === '.otf') {
            return p;
        }
        if (ext === '.ttc') {
            console.warn(
                '[weekly-report-pdf] 跳过 .ttc 字体（PDFKit 不兼容）:',
                p,
                '请设置 REPORT_PDF_FONT 为 .ttf，例如 C:\\Windows\\Fonts\\simhei.ttf'
            );
        }
    }
    return null;
}

function registerChineseFonts(doc) {
    const fontPath = resolveChineseFont();
    if (!fontPath) {
        return { regular: 'Helvetica', bold: 'Helvetica-Bold' };
    }
    try {
        const fontData = fs.readFileSync(fontPath);
        doc.registerFont('ReportZh', fontData);
        doc.registerFont('ReportZh-Bold', fontData);
        return { regular: 'ReportZh', bold: 'ReportZh-Bold' };
    } catch (err) {
        console.warn('[weekly-report-pdf] 注册中文字体失败:', err.message);
        return { regular: 'Helvetica', bold: 'Helvetica-Bold' };
    }
}

function generateWeeklyReportPdf(report) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', margin: 50 });
        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        const fonts = registerChineseFonts(doc);
        const fontRegular = fonts.regular;
        const fontBold = fonts.bold;

        const green = '#1e6f5c';
        const gray = '#64748b';
        const marginLeft = doc.page.margins.left;
        const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

        function resetX() {
            doc.x = marginLeft;
        }

        function h2(text) {
            resetX();
            doc.moveDown(0.6);
            doc.font(fontBold).fontSize(13).fillColor('#0f172a').text(text, { width: pageWidth });
            doc.moveDown(0.3);
        }

        function body(text, opts) {
            resetX();
            doc.font(fontRegular).fontSize(10.5).fillColor('#334155').text(text, {
                width: pageWidth,
                lineGap: 3,
                ...opts
            });
        }

        function statRow(items) {
            resetX();
            const colW = pageWidth / items.length;
            const startY = doc.y;
            items.forEach((item, i) => {
                const x = marginLeft + i * colW;
                doc.font(fontBold).fontSize(16).fillColor(green).text(String(item.value), x, startY, {
                    width: colW - 6,
                    align: 'center',
                    lineBreak: false
                });
                doc.font(fontRegular).fontSize(9).fillColor(gray).text(item.label, x, startY + 18, {
                    width: colW - 6,
                    align: 'center',
                    lineBreak: false
                });
            });
            doc.x = marginLeft;
            doc.y = startY + 42;
        }

        doc.rect(0, 0, doc.page.width, 120).fill(green);
        doc.y = 42;
        resetX();
        doc.fillColor('#ffffff').font(fontBold).fontSize(22).text('学习周报', { width: pageWidth });
        doc.font(fontRegular).fontSize(11).text('智教未来 · AI 智能体学习平台', { width: pageWidth });
        doc.fillColor('#0f172a');
        doc.y = 140;
        resetX();
        body(`学生：${report.student.username}`);
        body(`统计周期：${report.periodLabel}（近 ${report.days} 天）`);
        body(`生成时间：${(report.generatedAt || '').slice(0, 16).replace('T', ' ')}`);
        doc.moveDown(0.8);

        h2('一、本周概览');
        statRow([
            { label: '综合评级', value: report.overview.situation },
            { label: '热情指数', value: report.overview.enthusiasm },
            { label: '学习时长(分)', value: report.overview.studyMinutes },
            { label: '对话条数', value: report.overview.totalMessages }
        ]);
        statRow([
            { label: '活跃天数', value: report.overview.activeDays },
            { label: '连续学习(天)', value: report.overview.streakDays },
            { label: '语音占比(%)', value: report.overview.voiceRate },
            { label: '活跃智能体', value: (report.agentUsage || []).length }
        ]);

        h2('二、进步趋势（较上周）');
        const t = report.trend;
        const msgSign = t.messagesDelta >= 0 ? '+' : '';
        const minSign = t.minutesDelta >= 0 ? '+' : '';
        const daySign = t.activeDaysDelta >= 0 ? '+' : '';
        body(
            `对话次数：本周 ${t.thisWeek.messages} 次（${msgSign}${t.messagesDelta}）\n` +
                `学习时长：本周约 ${t.thisWeek.minutes} 分钟（${minSign}${t.minutesDelta} 分钟）\n` +
                `活跃天数：本周 ${t.thisWeek.activeDays} 天（${daySign}${t.activeDaysDelta} 天）\n` +
                `当前热情指数：${report.overview.enthusiasm} 分（综合评级：${report.overview.situation}）`
        );

        if (report.dailyTrend && report.dailyTrend.labels?.length) {
            doc.moveDown(0.5);
            body(
                '每日对话趋势：' +
                    report.dailyTrend.labels.map((lb, i) => `${lb}:${report.dailyTrend.messages[i]}`).join('  ')
            );
        }

        h2('三、对话摘要');
        if (!report.conversationSummaries.length) {
            body('本周暂无保存的对话记录。与智能体交流后将自动生成摘要。');
        } else {
            report.conversationSummaries.slice(0, 8).forEach((s, idx) => {
                if (doc.y > doc.page.height - 120) {
                    doc.addPage();
                    resetX();
                }
                body(
                    `${idx + 1}. ${s.agentName}（${s.messageCount} 条消息）\n` +
                        `最近更新：${(s.updatedAt || '').slice(0, 16).replace('T', ' ')}\n` +
                        `摘要：${s.summaryLine}` +
                        (s.lastReply ? `\n最近回复：${s.lastReply}` : '')
                );
                doc.moveDown(0.4);
            });
        }

        h2('四、薄弱环节与建议');
        report.weakAreas.forEach((w, idx) => {
            if (doc.y > doc.page.height - 80) {
                doc.addPage();
                resetX();
            }
            body(`${idx + 1}. 【${w.title}】${w.detail}`);
        });

        doc.moveDown(1);
        resetX();
        doc.font(fontRegular).fontSize(8).fillColor(gray).text(
            '本报告由平台根据学习行为与对话记录自动生成，仅供学习参考。',
            { align: 'center', width: pageWidth }
        );

        doc.end();
    });
}

module.exports = { generateWeeklyReportPdf, resolveChineseFont };
