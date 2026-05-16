const http = require('http');

const data = JSON.stringify({ 
    username: 'student', 
    password: '123456', 
    role: 'student' 
});

const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/login',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
    }
};

const req = http.request(options, (res) => {
    console.log('状态码:', res.statusCode);
    console.log('响应头:', res.headers);
    
    let body = '';
    res.on('data', (chunk) => {
        body += chunk;
    });
    res.on('end', () => {
        console.log('响应体:', body);
        try {
            const data = JSON.parse(body);
            if (data.success) {
                console.log('登录成功！');
            } else {
                console.log('登录失败:', data.message);
            }
        } catch (e) {
            console.log('解析JSON失败:', e.message);
        }
    });
});

req.on('error', (e) => {
    console.error('请求错误:', e.message);
    console.error('错误码:', e.code);
});

req.write(data);
req.end();