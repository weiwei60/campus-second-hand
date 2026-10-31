/**
 * 消息页交互（纯演示数据）
 * - 点击会话：清除该会话的未读角标
 * - 全部已读：清除列表中所有未读角标和分类红点
 */
(function () {
    'use strict';

    var toastEl = document.getElementById('toast');
    var toastTimer = null;

    function toast(message) {
        toastEl.textContent = message;
        toastEl.classList.add('show');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function () {
            toastEl.classList.remove('show');
        }, 1800);
    }

    /* ---------------- 顶部四个分类 ---------------- */
    document.querySelectorAll('.quick-item').forEach(function (item) {
        item.addEventListener('click', function () {
            toast(item.dataset.name + '消息：功能开发中');
        });
    });

    /* ---------------- 会话点击 ---------------- */
    function openChat(item) {
        item.classList.add('is-read');
        var name = item.querySelector('.chat-name').textContent;
        toast('正在打开与「' + name + '」的会话（演示）');
    }

    document.querySelectorAll('.chat-item').forEach(function (item) {
        item.setAttribute('tabindex', '0');
        item.setAttribute('role', 'button');

        item.addEventListener('click', function () {
            openChat(item);
        });

        item.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openChat(item);
            }
        });
    });

    /* ---------------- 全部已读 ---------------- */
    document.getElementById('mark-all-read').addEventListener('click', function () {
        document.querySelectorAll('.chat-item').forEach(function (item) {
            item.classList.add('is-read');
        });
        document.querySelectorAll('.quick-badge').forEach(function (badge) {
            badge.remove();
        });
        toast('已全部标为已读');
    });
})();
