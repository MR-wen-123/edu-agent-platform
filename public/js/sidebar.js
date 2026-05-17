/**
 * 侧栏导航：避免点击/聚焦时菜单区滚到底部（焦点 scrollIntoView）
 */
(function () {
    if ('scrollRestoration' in history) {
        history.scrollRestoration = 'manual';
    }

    function getNavMenu() {
        return document.querySelector('.sidebar .nav-menu');
    }

    function resetNavMenuScroll() {
        var menu = getNavMenu();
        if (menu) menu.scrollTop = 0;
    }

    function bindNavLinks() {
        document.querySelectorAll('.sidebar a.nav-link').forEach(function (link) {
            link.addEventListener('mousedown', function (e) {
                if (e.button !== 0) return;
                e.preventDefault();
                resetNavMenuScroll();
            });
            link.addEventListener('click', resetNavMenuScroll);
        });

        var menu = getNavMenu();
        if (menu) {
            menu.addEventListener('focusin', function () {
                requestAnimationFrame(resetNavMenuScroll);
            });
        }
    }

    function init() {
        resetNavMenuScroll();
        bindNavLinks();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
