/**
 * 首页首屏前执行：根据 URL 与登录 Cookie 设定 html 类，避免侧栏/主区闪烁
 */
(function () {
    var root = document.documentElement;
    var params = new URLSearchParams(window.location.search);
    var tab = (params.get('tab') || '').toLowerCase();
    if (!tab && window.location.hash) {
        tab = window.location.hash.replace(/^#/, '').toLowerCase();
    }
    root.classList.add(tab === 'knowledge' ? 'tab-knowledge' : 'tab-agents');

    try {
        var match = document.cookie.match(/(?:^|; )user=([^;]*)/);
        if (match) {
            var user = JSON.parse(decodeURIComponent(match[1]));
            if (user && user.role === 'student') {
                window.location.replace('chat.html');
                return;
            }
            if (user && user.role === 'teacher') {
                root.classList.add('teacher-user');
            }
        }
    } catch (e) { /* ignore */ }
})();
