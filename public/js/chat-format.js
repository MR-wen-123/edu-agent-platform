/**
 * 对话消息格式化：轻量 Markdown + KaTeX 数学公式
 */
(function (global) {
    function escapeHtml(text) {
        if (!text) return '';
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /** 转义后做安全内联格式（粗体、换行） */
    function formatBotMessageHtml(text) {
        var html = escapeHtml(text);
        html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        html = html.replace(/\n/g, '<br>');
        return html;
    }

    /** 无 KaTeX 时去掉 \( \) 分隔符，避免显示多余反斜杠 */
    function stripLatexDelimiters(html) {
        return html
            .replace(/\\\(|\\\)/g, '')
            .replace(/\\\[/g, '')
            .replace(/\\\]/g, '');
    }

    function renderMessageMath(element) {
        if (!element) return;
        if (typeof global.renderMathInElement === 'function') {
            try {
                global.renderMathInElement(element, {
                    delimiters: [
                        { left: '$$', right: '$$', display: true },
                        { left: '\\[', right: '\\]', display: true },
                        { left: '\\(', right: '\\)', display: false }
                    ],
                    throwOnError: false,
                    strict: 'ignore',
                    trust: false
                });
            } catch (e) {
                console.warn('KaTeX 渲染失败:', e);
            }
            return;
        }
        element.innerHTML = stripLatexDelimiters(element.innerHTML);
    }

    function applyToMessageElement(messageRoot) {
        if (!messageRoot) return;
        var bubble = messageRoot.querySelector('.ai-gen-block__body .message-bubble, .message-bubble');
        if (bubble && !bubble.classList.contains('typing') && !bubble.querySelector('.typing')) {
            renderMessageMath(bubble);
        }
    }

    global.ChatFormat = {
        formatBotMessageHtml: formatBotMessageHtml,
        renderMessageMath: renderMessageMath,
        applyToMessageElement: applyToMessageElement
    };
})(typeof window !== 'undefined' ? window : this);
