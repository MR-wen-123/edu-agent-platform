#!/usr/bin/env node
/**
 * 将本机可用的中文字体复制到 assets/fonts/NotoSansSC-Regular.ttf
 * 供学习周报 PDF 导出使用（PDFKit 不支持 .ttc）
 */

const fs = require('fs');
const path = require('path');
const { BUNDLED_FONT, ensureBundledFont, resolveChineseFont, FONT_SETUP_HINT } = require('../lib/report-font');

console.log('学习周报 PDF 字体配置');
const font = ensureBundledFont() || resolveChineseFont();
if (!font) {
    console.error('\n' + FONT_SETUP_HINT);
    console.error('\nWindows 示例：');
    console.error('  set REPORT_PDF_FONT=C:\\Windows\\Fonts\\simhei.ttf');
    console.error('  node scripts/setup-report-font.js');
    console.error('\nLinux 示例：');
    console.error('  sudo apt install fonts-noto-cjk');
    process.exit(1);
}
console.log('当前使用字体:', font);
if (path.resolve(font) === path.resolve(BUNDLED_FONT)) {
    console.log('已写入:', BUNDLED_FONT, '(' + fs.statSync(BUNDLED_FONT).size + ' 字节)');
}
