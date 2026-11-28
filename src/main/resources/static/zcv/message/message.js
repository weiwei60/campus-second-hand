/**
 * ============================================================
 * 消息页（zcv/message/message.html）
 * ============================================================
 * 数据来源：GET /chat/sessions
 *   返回当前用户所有会话：对方昵称/头像、商品标题、最后一条消息、未读数
 *
 * 与主框架（main.html）的协作：
 *   - main.js 收到 WebSocket 新消息后，会 postMessage 通知本页刷新列表；
 *   - 本页“全部已读”后也会通知主框架隐藏消息 Tab 红点。
 * ============================================================
 */
(function () {
    'use strict';

    var API_BASE = window.SCAvatar ? window.SCAvatar.API_BASE : 'http://localhost:8088';
    var SESSIONS_API = API_BASE + '/chat/sessions';
    var READ_ALL_API = API_BASE + '/chat/read-all';
    // 聊天页真实路径是 zcv/chat/chat.html，点击会话时用相对路径直接加载到右侧 iframe，
    // 不再经过 /zcv/chat.html 跳转页，避免部署路径/预览端口不一致时 404

    var token = localStorage.getItem('token') || '';

    var els = {
        list: document.getElementById('chat-list'),
        state: document.getElementById('chat-state'),
        stateIcon: document.querySelector('.chat-state-icon'),
        stateText: document.getElementById('chat-state-text'),
        count: document.getElementById('session-count'),
        readAll: document.getElementById('mark-all-read'),
        toast: document.getElementById('toast'),
        chatFrame: document.getElementById('chat-frame'),
        chatPlaceholder: document.getElementById('chat-placeholder')
    };

    var sessions = [];
    var requestSeq = 0; // 防止多个请求并发返回时旧数据覆盖新数据
    var toastTimer = null;
    var activeKey = '';   // 当前右侧打开的会话（goodsId-otherId）
    var lastWsState = ''; // 主框架 WebSocket 状态缓存，聊天 iframe 每次加载都要用

    init();

    function init() {
        bindEvents();
        loadSessions();
    }

    /* ==================== 事件绑定 ==================== */
    function bindEvents() {
        // 顶部四个分类入口：暂未接入真实数据，保留轻提示
        document.querySelectorAll('.quick-item').forEach(function (item) {
            item.addEventListener('click', function () {
                toast(item.dataset.name + '消息：功能开发中');
            });
        });

        els.readAll.addEventListener('click', markAllRead);

        // 与主框架（main.html）和右侧聊天 iframe 之间的消息中转：
        //   main --sc:refresh-sessions/sc:new-msg/sc:ws-state--> 本页
        //   本页 --sc:new-msg/sc:ws-state--> 聊天 iframe
        //   聊天 iframe --sc:need-ws-state/sc:session-updated/sc:back-to-list--> 本页
        window.addEventListener('message', function (event) {
            if (event.origin !== window.location.origin) return;
            var data = event.data;
            if (!data || !data.type) return;

            // 来自右侧聊天 iframe
            if (els.chatFrame && event.source === els.chatFrame.contentWindow) {
                if (data.type === 'sc:need-ws-state') {
                    // 先给缓存，再向主框架要最新状态
                    if (lastWsState) postToChat({ type: 'sc:ws-state', state: lastWsState });
                    notifyParent({ type: 'sc:need-ws-state' });
                    return;
                }
                if (data.type === 'sc:session-updated') {
                    // 聊天页发完消息/标记已读后，刷新左侧列表，把最新消息回显出来
                    loadSessions();
                    notifyParent({ type: 'sc:session-updated' });
                    return;
                }
                if (data.type === 'sc:back-to-list') {
                    closeChat();
                }
                return;
            }

            // 来自主框架
            if (event.source !== window.parent) return;
            if (data.type === 'sc:refresh-sessions') {
                loadSessions();
                return;
            }
            if (data.type === 'sc:ws-state') {
                lastWsState = data.state || '';
                postToChat(data);
                return;
            }
            if (data.type === 'sc:new-msg') {
                postToChat(data);
            }
        });

        // iframe 从 display:none 切回可见时重新拉一次，保证列表和未读数是最新的
        document.addEventListener('visibilitychange', function () {
            if (!document.hidden) loadSessions();
        });

        // 从聊天页返回时，浏览器会直接从 bfcache 恢复本页（不会重新执行脚本），
        // 这里必须再拉一次，否则列表里的“最后一条消息 / 未读数”还是进入聊天前的旧数据
        window.addEventListener('pageshow', function (event) {
            if (event.persisted) loadSessions();
        });
    }

    /* ==================== 拉取会话列表 ==================== */
    function loadSessions() {
        if (!token) {
            els.count.textContent = '未登录';
            showState('请先登录后查看消息', '💬');
            return;
        }

        var seq = ++requestSeq;
        if (!sessions.length) {
            els.count.textContent = '正在加载…';
            showState('正在加载会话…', '💬');
        }

        fetch(SESSIONS_API, {
            method: 'GET',
            headers: { 'Authorization': token }
        })
            .then(function (response) {
                if (response.status === 401) {
                    throw new Error('登录已过期，请重新登录');
                }
                return response.json().catch(function () { return {}; });
            })
            .then(function (data) {
                if (seq !== requestSeq) return; // 已有更新的请求，丢弃旧结果
                if (!data || data.code !== 200) {
                    throw new Error((data && data.msg) || '会话加载失败');
                }
                sessions = Array.isArray(data.data) ? data.data : [];
                renderSessions();
                notifyParent({
                    type: 'sc:sessions-loaded',
                    count: sessions.length,
                    unreadTotal: totalUnread()
                });
            })
            .catch(function (error) {
                if (seq !== requestSeq) return;
                els.count.textContent = '加载失败';
                showState((error && error.message) || '会话加载失败，请稍后重试', '⚠️');
            });
    }

    /* ==================== 渲染会话列表 ==================== */
    function renderSessions() {
        els.list.innerHTML = '';
        els.count.textContent = sessions.length ? '共 ' + sessions.length + ' 个会话' : '暂无会话';

        if (!sessions.length) {
            showState('还没有聊天记录，去发现页逛逛吧～', '💬');
            return;
        }

        els.state.hidden = true;
        sessions.forEach(function (session) {
            els.list.appendChild(buildSessionItem(session));
        });
        // 列表刷新后恢复当前会话的高亮
        applyActiveItem();
    }

    // 会话唯一标识：同一对用户不同商品算不同会话
    function sessionKey(session) {
        return String(session.goodsId) + '-' + String(session.otherId);
    }

    function applyActiveItem() {
        document.querySelectorAll('.chat-item').forEach(function (item) {
            var active = !!activeKey && item.dataset.key === activeKey;
            item.classList.toggle('is-active', active);
            // 正在看的会话永远不显示未读角标（微信逻辑：打开即已读）
            if (active) {
                item.classList.add('is-read');
                var badge = item.querySelector('.unread');
                if (badge) badge.remove();
            }
        });
    }

    function buildSessionItem(session) {
        var item = document.createElement('li');
        item.className = 'chat-item';
        item.tabIndex = 0;
        item.setAttribute('role', 'button');
        item.setAttribute('aria-label', '与' + (session.userName || '对方') + '的会话');
        item.dataset.key = sessionKey(session);

        // 左侧头像：优先显示数据库头像，加载失败退回昵称首字
        var avatar = document.createElement('span');
        avatar.className = 'chat-avatar avatar-' + (Math.abs(toInt(session.otherId)) % 6 + 1);
        fillAvatar(avatar, session.avatar, session.userName, session.otherId);
        item.appendChild(avatar);

        var main = document.createElement('div');
        main.className = 'chat-main';

        var row = document.createElement('div');
        row.className = 'chat-row';
        var name = document.createElement('span');
        name.className = 'chat-name';
        name.textContent = session.userName || ('用户 ' + (session.otherId || ''));
        row.appendChild(name);
        main.appendChild(row);

        // 最后一条消息：前面带一个商品名小标签，方便区分同一卖家的不同商品
        var preview = document.createElement('p');
        preview.className = 'chat-msg';
        if (session.goodsName) {
            var goods = document.createElement('span');
            goods.className = 'chat-goods';
            goods.textContent = '《' + session.goodsName + '》';
            preview.appendChild(goods);
        }
        // 消息内容来自用户输入，必须用 textContent，避免 XSS
        preview.appendChild(document.createTextNode(session.lastContent || ''));
        main.appendChild(preview);
        item.appendChild(main);

        // 右侧时间 + 未读数
        var side = document.createElement('div');
        side.className = 'chat-side';

        var time = document.createElement('time');
        time.className = 'chat-time';
        time.textContent = formatSessionTime(session.lastTime);
        side.appendChild(time);

        var unread = toInt(session.unreadCount);
        if (unread > 0) {
            var badge = document.createElement('span');
            badge.className = 'unread';
            badge.textContent = unread > 99 ? '99+' : String(unread);
            side.appendChild(badge);
        }
        item.appendChild(side);

        item.addEventListener('click', function () {
            openChat(session, item);
        });
        item.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openChat(session, item);
            }
        });

        return item;
    }

    /* ==================== 点击会话：右侧直接打开聊天 ==================== */
    function openChat(session, item) {
        var key = sessionKey(session);
        // 已经在看这个会话时不要重载 iframe，否则会丢掉输入框里没发出去的草稿
        var sameSession = key === activeKey && !els.chatFrame.hidden && !!els.chatFrame.getAttribute('src');

        activeKey = key;

        // 先在本地清掉未读角标，聊天页加载后会调用 /chat/read 真正落库
        item.classList.add('is-read');
        var badge = item.querySelector('.unread');
        if (badge) badge.remove();
        session.unreadCount = 0;
        applyActiveItem();

        if (sameSession) return;

        var params = new URLSearchParams();
        params.set('otherId', String(session.otherId));
        params.set('goodsId', String(session.goodsId));
        if (session.userName) params.set('name', session.userName);
        if (session.avatar) params.set('avatar', session.avatar);

        // 用相对路径直接加载真实聊天页，不跳转页面
        els.chatFrame.src = '../chat/chat.html?' + params.toString();
        els.chatFrame.hidden = false;
        els.chatPlaceholder.hidden = true;
        // 窄屏下隐藏左侧列表，让聊天面板占满
        document.body.classList.add('chat-open');
    }

    /* ==================== 关闭聊天面板，回到会话列表 ==================== */
    function closeChat() {
        els.chatFrame.hidden = true;
        els.chatFrame.src = 'about:blank'; // 卸载聊天页，避免后台继续占用连接
        els.chatPlaceholder.hidden = false;
        document.body.classList.remove('chat-open');
        activeKey = '';
        applyActiveItem();
        loadSessions();
    }

    function postToChat(message) {
        if (!els.chatFrame || els.chatFrame.hidden) return;
        var target = els.chatFrame.contentWindow;
        if (!target) return;
        try {
            target.postMessage(message, window.location.origin);
        } catch (error) {
            /* iframe 还没加载完时忽略 */
        }
    }

    /* ==================== 全部已读 ==================== */
    function markAllRead() {
        if (!token) {
            toast('请先登录');
            return;
        }
        if (!sessions.length) {
            toast('暂无会话');
            return;
        }

        els.readAll.disabled = true;

        fetch(READ_ALL_API, {
            method: 'POST',
            headers: { 'Authorization': token }
        })
            .then(function (response) {
                return response.json().catch(function () { return {}; });
            })
            .then(function (data) {
                if (!data || data.code !== 200) {
                    toast((data && data.msg) || '操作失败，请稍后重试');
                    return;
                }

                sessions.forEach(function (session) {
                    session.unreadCount = 0;
                });
                document.querySelectorAll('.chat-item').forEach(function (item) {
                    item.classList.add('is-read');
                    var badge = item.querySelector('.unread');
                    if (badge) badge.remove();
                });
                notifyParent({ type: 'sc:sessions-read-all' });
                toast('已全部标为已读');
            })
            .catch(function () {
                toast('网络异常，请稍后再试');
            })
            .finally(function () {
                els.readAll.disabled = false;
            });
    }

    /* ==================== 工具函数 ==================== */
    function fillAvatar(el, path, name, id) {
        // getFullAvatarUrl 会在 path 为空时返回默认头像 /upload/img.png
        var url = window.getFullAvatarUrl
            ? window.getFullAvatarUrl(path || '')
            : API_BASE + '/upload/img.png';

        var img = document.createElement('img');
        img.alt = name || '头像';
        img.onerror = function () {
            img.remove();
            el.textContent = initial(name);
        };
        img.src = url;
        el.appendChild(img);
    }

    function initial(name) {
        var text = (name || '?').trim();
        return text.charAt(0) || '?';
    }

    function formatSessionTime(value) {
        var date = parseTime(value);
        if (!date) return '';

        var now = new Date();
        var sameDay = date.getFullYear() === now.getFullYear()
            && date.getMonth() === now.getMonth()
            && date.getDate() === now.getDate();

        // 今天显示 HH:mm，以前显示 MM-dd
        if (sameDay) {
            return pad(date.getHours()) + ':' + pad(date.getMinutes());
        }
        return pad(date.getMonth() + 1) + '-' + pad(date.getDate());
    }

    function parseTime(value) {
        if (value == null || value === '') return null;

        // LocalDateTime 被序列化成数组时：[2026, 11, 5, 12, 34, 56]
        if (Array.isArray(value)) {
            return new Date(
                value[0] || 1970,
                (value[1] || 1) - 1,
                value[2] || 1,
                value[3] || 0,
                value[4] || 0,
                value[5] || 0
            );
        }

        var text = String(value).trim().replace('T', ' ');
        // Safari 不支持 "2026-11-05 12:34:56"，换成斜杠格式
        var date = new Date(text.replace(/-/g, '/'));
        return isNaN(date.getTime()) ? null : date;
    }

    function pad(number) {
        return number < 10 ? '0' + number : String(number);
    }

    function toInt(value) {
        var number = parseInt(value, 10);
        return isNaN(number) || number < 0 ? 0 : number;
    }

    function totalUnread() {
        return sessions.reduce(function (sum, session) {
            return sum + toInt(session.unreadCount);
        }, 0);
    }

    function showState(text, icon) {
        if (els.stateIcon) els.stateIcon.textContent = icon || '💬';
        els.stateText.textContent = text;
        els.state.hidden = false;
    }

    function notifyParent(message) {
        if (window.parent && window.parent !== window) {
            window.parent.postMessage(message, window.location.origin);
        }
    }

    function toast(message) {
        els.toast.textContent = message;
        els.toast.classList.add('show');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function () {
            els.toast.classList.remove('show');
        }, 1800);
    }
})();
