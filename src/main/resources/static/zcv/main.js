/**
 * ============================================================
 * 主框架全局脚本（zcv/main.html）
 * ============================================================
 * 职责：
 *   1. 全站只保留一条 WebSocket 连接（聊天页在 iframe 里不再重复连接）；
 *   2. 收到新消息时刷新消息 iframe 的会话列表，并在“消息”Tab 上显示红点；
 *   3. 把新消息和连接状态转发给 iframe 中的聊天页，保证聊天窗口实时收消息。
 *
 * 与子页面的消息协议（postMessage）：
 *   main -> iframe : sc:refresh-sessions 重新拉会话列表
 *                    sc:new-msg          转发 WebSocket 原始消息
 *                    sc:ws-state          连接状态 online / connecting / offline
 *   iframe -> main : sc:need-ws-state     聊天页加载后主动询问当前连接状态
 *                    sc:session-updated   聊天页发消息/标已读后通知刷新列表
 *                    sc:sessions-read-all 消息页“全部已读”后隐藏红点
 * ============================================================
 */
(function () {
    'use strict';

    var API_BASE = window.SCAvatar ? window.SCAvatar.API_BASE : 'http://localhost:8088';
    var WS_BASE = API_BASE.replace(/^http/i, 'ws');
    var token = localStorage.getItem('token') || '';

    var dot = document.getElementById('message-tab-dot');
    var messageTab = document.querySelector('.tab[data-tab="message"]');

    var socket = null;
    var reconnectTimer = null;
    var reconnectDelay = 2000;
    var reconnectCount = 0;
    var manualClose = false;
    var wsState = 'connecting';

    if (!token) return; // 未登录不建立连接

    init();

    function init() {
        bindEvents();
        connect();
    }

    /* ==================== WebSocket ==================== */
    function connect() {
        if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
            return;
        }

        setWsState('connecting');

        try {
            socket = new WebSocket(WS_BASE + '/ws/chat?token=' + encodeURIComponent(token));
        } catch (error) {
            scheduleReconnect();
            return;
        }

        socket.onopen = function () {
            reconnectDelay = 2000;
            reconnectCount = 0;
            setWsState('online');
        };

        socket.onmessage = function (event) {
            var data;
            try {
                data = JSON.parse(event.data);
            } catch (error) {
                return;
            }
            if (!data || data.type !== 'newMsg') return;

            // 1) 通知消息页重新拉会话列表：最后一条消息、时间、未读数都会更新
            notifySessions();

            // 2) 转发给聊天页（聊天页可能开在任意一个 iframe 里）
            broadcastToFrames({ type: 'sc:new-msg', payload: data });

            // 3) 用户不在消息页时，在顶部“消息”Tab 上亮红点
            if (!isMessageTabActive()) {
                showDot();
            }
        };

        socket.onerror = function () {
            // 之后一定会触发 onclose，重连逻辑统一放到 onclose 里
        };

        socket.onclose = function (event) {
            socket = null;
            if (manualClose) return;

            // 1000 是服务端主动关闭：Token 无效，或同账号在别的标签页登录把连接顶掉了
            if (event && event.code === 1000) {
                setWsState('offline');
                return;
            }
            scheduleReconnect();
        };
    }

    function scheduleReconnect() {
        if (reconnectTimer) return;

        if (reconnectCount >= 5) {
            setWsState('offline');
            return;
        }

        reconnectCount += 1;
        setWsState('connecting');

        reconnectTimer = window.setTimeout(function () {
            reconnectTimer = null;
            connect();
        }, reconnectDelay);
        reconnectDelay = Math.min(reconnectDelay * 1.6, 15000);
    }

    function setWsState(state) {
        wsState = state;
        broadcastToFrames({ type: 'sc:ws-state', state: state });
    }

    /* ==================== 与 iframe 通信 ==================== */
    function broadcastToFrames(message) {
        var frames = document.querySelectorAll('.app-frame');
        frames.forEach(function (frame) {
            if (!frame.contentWindow) return;
            try {
                frame.contentWindow.postMessage(message, window.location.origin);
            } catch (error) {
                // iframe 还没加载完成时发送失败，忽略即可
            }
        });
    }

    // 只刷新会话列表，不转发消息
    function notifySessions() {
        broadcastToFrames({ type: 'sc:refresh-sessions' });
    }

    function bindEvents() {
        // 点击消息 Tab：隐藏红点，并在 iframe 已加载时刷新一次列表
        if (messageTab) {
            messageTab.addEventListener('click', function () {
                hideDot();
                // 懒加载的 iframe 会在自己的 onload 里拉数据；
                // 已加载的 iframe 用这条消息即时刷新
                window.setTimeout(notifySessions, 80);
            });
        }

        // 直接访问 main.html#message 时也不显示红点
        window.addEventListener('hashchange', function () {
            if (window.location.hash === '#message') hideDot();
        });
        if (window.location.hash === '#message') hideDot();

        // 接收子页面发来的消息
        window.addEventListener('message', function (event) {
            if (event.origin !== window.location.origin) return;
            var data = event.data;
            if (!data || !data.type) return;

            if (data.type === 'sc:need-ws-state' && event.source) {
                event.source.postMessage({ type: 'sc:ws-state', state: wsState }, window.location.origin);
                return;
            }
            if (data.type === 'sc:session-updated') {
                notifySessions();
                return;
            }
            if (data.type === 'sc:sessions-read-all') {
                hideDot();
            }
        });

        // 关闭页面时主动断开，避免后端在线表里留下死连接
        window.addEventListener('beforeunload', function () {
            manualClose = true;
            if (socket) socket.close();
        });
    }

    /* ==================== 红点 ==================== */
    function showDot() {
        if (dot) dot.hidden = false;
    }

    function hideDot() {
        if (dot) dot.hidden = true;
    }

    function isMessageTabActive() {
        var active = document.querySelector('.tab.active');
        return !!active && active.dataset.tab === 'message';
    }
})();
