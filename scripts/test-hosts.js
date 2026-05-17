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

async function trySmms() {
    const form = new FormData();
    form.append('smfile', fs.createReadStream(png), { filename: 't.png', contentType: 'image/png' });
    const headers = { ...form.getHeaders() };
    if (process.env.SMMS_TOKEN) headers.Authorization = process.env.SMMS_TOKEN;
    const r = await axios.post('https://sm.ms/api/v2/upload', form, {
        headers,
        validateStatus: () => true,
        timeout: 30000
    });
    console.log('smms status', r.status, JSON.stringify(r.data).slice(0, 200));
    if (r.data && r.data.success && r.data.data && r.data.data.url) return r.data.data.url;
    if (r.data && r.data.data && r.data.data.url) return r.data.data.url;
    throw new Error('smms failed');
}

async function tryCatbox() {
    const form = new FormData();
    form.append('fileToUpload', fs.createReadStream(png));
    form.append('reqtype', 'fileupload');
    const r = await axios.post('https://catbox.moe/user/api.php', form, {
        headers: form.getHeaders(),
        validateStatus: () => true,
        timeout: 30000
    });
    console.log('catbox', r.status, String(r.data).slice(0, 120));
    if (r.status === 200 && String(r.data).startsWith('https://')) return String(r.data).trim();
    throw new Error('catbox failed');
}

async function try0x0() {
    const form = new FormData();
    form.append('file', fs.createReadStream(png));
    const r = await axios.post('https://0x0.st', form, {
        headers: form.getHeaders(),
        validateStatus: () => true,
        timeout: 30000
    });
    console.log('0x0', r.status, String(r.data).slice(0, 120));
    if (r.status === 200 && String(r.data).trim().startsWith('https://')) return String(r.data).trim();
    throw new Error('0x0 failed');
}

async function tryPicgo() {
    const form = new FormData();
    form.append('file', fs.createReadStream(png), { filename: 't.png', contentType: 'image/png' });
    const r = await axios.post('https://www.picgo.net/api/1/upload', form, {
        headers: form.getHeaders(),
        validateStatus: () => true,
        timeout: 30000
    });
    console.log('picgo', r.status, JSON.stringify(r.data).slice(0, 150));
    throw new Error('picgo');
}

async function tryRemit() {
    const form = new FormData();
    form.append('file', fs.createReadStream(png), { filename: 't.png', contentType: 'image/png' });
    const r = await axios.post('https://img.remit.ee/api/upload', form, {
        headers: {
            ...form.getHeaders(),
            Origin: 'https://img.remit.ee',
            Referer: 'https://img.remit.ee/zh-CN'
        },
        validateStatus: () => true,
        timeout: 30000
    });
    console.log('remit', r.status, JSON.stringify(r.data).slice(0, 120));
    if (r.data && r.data.success && r.data.url) {
        return 'https://img.remit.ee' + (r.data.url.startsWith('/') ? '' : '/') + r.data.url.replace(/^\//, '/');
    }
    const u = r.data && r.data.url;
    if (u) return u.startsWith('http') ? u : 'https://img.remit.ee' + u;
    throw new Error('remit failed');
}

async function trySuperbed() {
    const form = new FormData();
    form.append('file', fs.createReadStream(png));
    form.append('token', process.env.SUPERBED_TOKEN || '');
    form.append('categories', '');
    const r = await axios.post('https://api.superbed.cn/upload', form, {
        headers: form.getHeaders(),
        validateStatus: () => true,
        timeout: 30000
    });
    console.log('superbed', r.status, JSON.stringify(r.data).slice(0, 150));
    throw new Error('superbed');
}

async function tryTelegraph() {
    const form = new FormData();
    form.append('file', fs.createReadStream(png), { filename: 't.png', contentType: 'image/png' });
    const r = await axios.post('https://telegra.ph/upload', form, {
        headers: form.getHeaders(),
        validateStatus: () => true,
        timeout: 30000
    });
    console.log('telegraph', r.status, JSON.stringify(r.data).slice(0, 200));
    if (Array.isArray(r.data) && r.data[0] && r.data[0].src) {
        return 'https://telegra.ph' + r.data[0].src;
    }
    throw new Error('telegraph failed');
}

(async () => {
    for (const [name, fn] of [
        ['smms', trySmms],
        ['catbox', tryCatbox],
        ['0x0', try0x0],
        ['telegraph', tryTelegraph],
        ['remit', tryRemit]
    ]) {
        try {
            const url = await fn();
            console.log(name, 'OK', url);
        } catch (e) {
            console.log(name, 'ERR', e.message);
        }
    }
})();
