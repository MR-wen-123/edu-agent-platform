require('dotenv').config();
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

const png = path.join(__dirname, 't.png');
if (!fs.existsSync(png)) {
    fs.writeFileSync(
        png,
        Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
            'base64'
        )
    );
}

(async () => {
    const key = process.env.ZHIPU_API_KEY;
    if (!key) {
        console.log('no ZHIPU_API_KEY');
        return;
    }
    const form = new FormData();
    form.append('file', fs.createReadStream(png), { filename: 'test.png', contentType: 'image/png' });
    form.append('purpose', 'agent');

    const url = 'https://open.bigmodel.cn/api/paas/v4/files';
    const r = await axios.post(url, form, {
        headers: {
            ...form.getHeaders(),
            Authorization: `Bearer ${key}`
        },
        validateStatus: () => true,
        timeout: 60000
    });
    console.log('upload', r.status, JSON.stringify(r.data, null, 2));

    if (r.data && r.data.id) {
        const fileId = r.data.id;
        const r2 = await axios.get(`https://open.bigmodel.cn/api/paas/v4/files/${fileId}`, {
            headers: { Authorization: `Bearer ${key}` },
            validateStatus: () => true
        });
        console.log('get file', r2.status, JSON.stringify(r2.data, null, 2));
    }
})();
