require('dotenv').config();
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

const png = path.join(__dirname, 't.png');
const key = process.env.ZHIPU_API_KEY;
const model = process.env.ZHIPU_VISION_MODEL || 'glm-4.6v-flash';

(async () => {
    const form = new FormData();
    form.append('file', fs.createReadStream(png), { filename: 'test.png', contentType: 'image/png' });
    form.append('purpose', 'agent');
    const up = await axios.post('https://open.bigmodel.cn/api/paas/v4/files', form, {
        headers: { ...form.getHeaders(), Authorization: `Bearer ${key}` },
        timeout: 60000
    });
    const fileId = up.data.id;
    console.log('fileId', fileId);

    const remitForm = new FormData();
    remitForm.append('file', fs.createReadStream(png), { filename: 't.png' });
    const remit = await axios.post('https://img.remit.ee/api/upload', remitForm, {
        headers: { ...remitForm.getHeaders(), Origin: 'https://img.remit.ee', Referer: 'https://img.remit.ee/zh-CN' },
        validateStatus: () => true
    });
    const remitUrl = 'https://img.remit.ee' + remit.data.url;

    const candidates = [
        remitUrl,
        `https://open.bigmodel.cn/api/paas/v4/files/${fileId}`,
        fileId
    ];

    for (const imageUrl of candidates) {
        try {
            const r = await axios.post(
                process.env.ZHIPU_API_URL || 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
                {
                    model,
                    messages: [
                        {
                            role: 'user',
                            content: [
                                { type: 'image_url', image_url: { url: imageUrl } },
                                { type: 'text', text: '这是什么颜色？一句话' }
                            ]
                        }
                    ],
                    max_tokens: 100
                },
                {
                    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
                    timeout: 90000,
                    validateStatus: () => true
                }
            );
            const content = r.data?.choices?.[0]?.message?.content;
            console.log('\nURL:', imageUrl.slice(0, 80));
            console.log('status', r.status, content || JSON.stringify(r.data).slice(0, 150));
        } catch (e) {
            console.log('\nURL fail', imageUrl.slice(0, 60), e.message);
        }
    }
})();
