/**
 * 「AI生成」内容标识（供对话、周报等页面复用）
 */
(function (global) {
    var LABEL = 'AI生成';

    var TITLES = {
        text: '文字内容由人工智能生成',
        image: '图片内容由人工智能生成',
        video: '视频内容由人工智能生成',
        animation: '动画内容由人工智能生成',
        audio: '语音由人工智能合成'
    };

    function badgeHtml(kind) {
        kind = kind || 'text';
        var title = TITLES[kind] || TITLES.text;
        return (
            '<span class="ai-gen-badge ai-gen-badge--' +
            kind +
            '" title="' +
            title +
            '" aria-label="' +
            LABEL +
            '">' +
            LABEL +
            '</span>'
        );
    }

    function labelRowHtml(kind) {
        return '<div class="ai-gen-block__label-row">' + badgeHtml(kind) + '</div>';
    }

    function wrapBodyHtml(innerHtml, kind) {
        kind = kind || 'text';
        return (
            '<div class="ai-gen-block ai-gen-block--' +
            kind +
            '">' +
            labelRowHtml(kind) +
            '<div class="ai-gen-block__body">' +
            innerHtml +
            '</div></div>'
        );
    }

    function botBubbleHtml(escapedText) {
        return wrapBodyHtml('<div class="message-bubble">' + escapedText + '</div>', 'text');
    }

    function speechFeedbackShell(innerHtml, extraClass) {
        extraClass = extraClass || '';
        return (
            '<div class="speech-feedback ai-gen-block' +
            extraClass +
            '">' +
            labelRowHtml('text') +
            innerHtml +
            '</div>'
        );
    }

    function botActionsHtml(escapedTextForBtn) {
        return (
            '<button type="button" class="voice-msg-btn" data-text="' +
            escapedTextForBtn +
            '">朗读</button>'
        );
    }

    function typingBubbleHtml() {
        return (
            '<div class="message-bubble typing-wrap">' +
            labelRowHtml('text') +
            '<span class="typing">AI 正在思考…</span></div>'
        );
    }

    global.AiGenerated = {
        LABEL: LABEL,
        badgeHtml: badgeHtml,
        labelRowHtml: labelRowHtml,
        wrapBodyHtml: wrapBodyHtml,
        botBubbleHtml: botBubbleHtml,
        speechFeedbackShell: speechFeedbackShell,
        botActionsHtml: botActionsHtml,
        typingBubbleHtml: typingBubbleHtml
    };
})(typeof window !== 'undefined' ? window : this);
