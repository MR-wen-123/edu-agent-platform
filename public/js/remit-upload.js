/**
 * 题目图片上传至图床（服务端代理 → SM.MS / remit 等），返回 HTTPS 公网链接
 */
var RemitUpload = (function () {
    var REMIT_PAGE = 'https://sm.ms';

    function resolvePublicUrl(pathOrUrl) {
        if (!pathOrUrl) return '';
        var s = String(pathOrUrl).trim();
        if (/^https?:\/\//i.test(s)) {
            return s.replace(/^http:\/\//i, 'https://');
        }
        return 'https://img.remit.ee' + (s.charAt(0) === '/' ? s : '/' + s);
    }

    function uploadViaProxy(file, apiBase, token) {
        var form = new FormData();
        form.append('image', file);
        return fetch((apiBase || '/api') + '/chat/host-upload', {
            method: 'POST',
            headers: token ? { Authorization: token } : {},
            body: form
        }).then(function (res) {
            return res.json().then(function (data) {
                if (!res.ok) {
                    if (res.status === 404) {
                        throw new Error('图床代理接口未就绪，请在项目目录重启 node server.js');
                    }
                    throw new Error(data.error || '图床上传失败');
                }
                if (!data.imageUrl) {
                    throw new Error('未获取到图床链接');
                }
                return data.imageUrl;
            });
        });
    }

    /**
     * @param {File} file
     * @param {{ apiBase?: string, token?: string }} opts
     * @returns {Promise<string>} HTTPS 图片地址
     */
    function uploadQuestionImage(file, opts) {
        opts = opts || {};
        return uploadViaProxy(file, opts.apiBase, opts.token);
    }

    return {
        REMIT_PAGE: REMIT_PAGE,
        uploadQuestionImage: uploadQuestionImage,
        resolvePublicUrl: resolvePublicUrl
    };
})();
