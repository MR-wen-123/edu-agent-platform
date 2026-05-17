const axios = require('axios');

/**
 * 多模态对话（OpenAI 兼容：智谱 / 豆包等）
 * @param {object} config - { url, key, model }
 * @param {Array} messages - 含 system + user multimodal content
 */
function isVisionModelError(err) {
    const msg = [
        err && err.message,
        err && err.response && err.response.data && JSON.stringify(err.response.data)
    ]
        .filter(Boolean)
        .join(' ');
    return /不支持|not support|multimodal|image|vision|模态|invalid.*model|model.*invalid|400|422/i.test(msg);
}

async function callVisionLLM(config, messages) {
    if (!config || !config.url || !config.key) {
        throw new Error('视觉模型未配置 API，请检查 ZHIPU_API_KEY 与 ZHIPU_API_URL');
    }
    if (!config.model) {
        throw new Error('未指定视觉模型 ID（ZHIPU_VISION_MODEL）');
    }
    const response = await axios.post(
        config.url,
        {
            model: config.model,
            messages,
            temperature: 0.4,
            max_tokens: 2048,
            stream: false
        },
        {
            headers: {
                Authorization: `Bearer ${config.key}`,
                'Content-Type': 'application/json'
            },
            timeout: parseInt(process.env.VISION_API_TIMEOUT_MS || '90000', 10)
        }
    );
    const content = response.data?.choices?.[0]?.message?.content;
    if (!content) {
        throw new Error('视觉模型未返回有效内容');
    }
    return content;
}

/**
 * 先调用主视觉模型，若模型不支持图片则尝试回退模型（如 glm-4.6v-flash）
 */
async function callVisionLLMWithFallback(primaryConfig, fallbackConfig, messages) {
    try {
        const reply = await callVisionLLM(primaryConfig, messages);
        return { reply, visionModel: primaryConfig.model };
    } catch (err) {
        if (!fallbackConfig || !fallbackConfig.model) {
            throw err;
        }
        if (!isVisionModelError(err)) {
            throw err;
        }
        console.warn(
            `视觉模型 ${primaryConfig.model} 不可用，回退 ${fallbackConfig.model}:`,
            err.message
        );
        const reply = await callVisionLLM(fallbackConfig, messages);
        return { reply, visionModel: fallbackConfig.model, visionFallbackUsed: true };
    }
}

/**
 * @param {object} opts
 * @param {object} opts.visionConfig
 * @param {string} opts.systemPrompt
 * @param {string} opts.userText
 * @param {string} opts.ocrText
 * @param {string} [opts.imageUrl] - 公网 HTTPS 图片地址（优先）
 * @param {string} [opts.imageBase64]
 * @param {string} [opts.mimeType]
 * @param {function} opts.fallbackTextLLM - async (messages) => string
 */
async function answerQuestionWithVision(opts) {
    const {
        visionConfig,
        visionFallbackConfig,
        systemPrompt,
        userText,
        ocrText,
        imageUrl,
        imageBase64,
        mimeType,
        fallbackTextLLM
    } = opts;

    const textPart = opts.buildUserText
        ? opts.buildUserText(userText, ocrText)
        : require('./question-image').buildVisionUserText(userText, ocrText);

    // glm-4.6v-flash 等视觉模型仅支持公网 HTTPS 图片链接（不支持 base64）
    const preferUrl = process.env.QUESTION_VISION_URL_ONLY !== 'false';
    let imagePart;
    if (preferUrl && imageUrl) {
        imagePart = {
            type: 'image_url',
            image_url: { url: imageUrl }
        };
    } else if (imageBase64 && mimeType) {
        imagePart = {
            type: 'image_url',
            image_url: { url: `data:${mimeType};base64,${imageBase64}` }
        };
    } else if (imageUrl) {
        imagePart = {
            type: 'image_url',
            image_url: { url: imageUrl }
        };
    } else {
        throw new Error('缺少题目图片公网 HTTPS 链接');
    }

    const userContent = [imagePart, { type: 'text', text: textPart }];

    const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
    ];

    try {
        const visionResult = await callVisionLLMWithFallback(
            visionConfig,
            visionFallbackConfig,
            messages
        );
        return {
            reply: visionResult.reply,
            usedVision: true,
            visionModel: visionResult.visionModel,
            visionFallbackUsed: !!visionResult.visionFallbackUsed
        };
    } catch (err) {
        console.error('视觉模型调用失败，尝试 glm-4-flash-250414 + OCR 文本回退:', err.message);
        if (typeof fallbackTextLLM !== 'function') {
            throw err;
        }
        const fallbackUser = [
            textPart,
            '',
            '【说明】图片视觉理解暂不可用，请主要依据 OCR 文字与学生说明作答。'
        ].join('\n');
        const reply = await fallbackTextLLM([
            { role: 'system', content: systemPrompt },
            { role: 'user', content: fallbackUser }
        ]);
        return {
            reply,
            usedVision: false,
            visionError: err.message,
            visionModel: visionConfig && visionConfig.model
        };
    }
}

module.exports = {
    callVisionLLM,
    callVisionLLMWithFallback,
    answerQuestionWithVision
};
