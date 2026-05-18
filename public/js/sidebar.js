/**
 * 侧栏导航：统一顺序（见 styles.css data-nav + order），避免跳转后当前项视觉上“掉到底部”
 */
(function () {
    if ('scrollRestoration' in history) {
        history.scrollRestoration = 'manual';
    }

    function getNavMenu() {
        return document.querySelector('.sidebar .nav-menu');
    }

    function init() {
        var menu = getNavMenu();
        if (menu) menu.scrollTop = 0;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
