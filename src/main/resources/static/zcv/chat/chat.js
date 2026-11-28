/**
 * ============================================================
 * 聊天页交互（zcv/chat/chat.html）
 * ============================================================
 * 入口参数（query string）：
 *   otherId  对方用户 ID（必填）
 *   goodsId  关联商品 ID（必填，后端发送消息时要求非空）
 *   name     对方昵称（可选；缺省时用商品发布人昵称补全）
 *   avatar   对方头像路径（可选，如 /upload/xxx.png）
 *
 * 已对接的真实接口：
 *   GET  /chat/history         历史消息（query 参数 otherId / goodsId）
 *   POST /user/chat            发送消息（表单参数 receiverId / goodsId / content）
 *   POST /chat/read            进入会话后把对方消息标为已读
 *   WS   /ws/chat?token=xxx    接收对方发来的实时消息（被 iframe 嵌入时复用主框架连接）
 *   GET  /goods/detail?id=     顶部“关联商品”卡片（公开接口，无需 Token）
 * ============================================================
 */
(function () {
    'use strict';

    /* ==================== 配置 ==================== */
    // 与 avatar.js 共用后端地址（application.yml 中 server.port = 8088）
    var API_BASE = window.SCAvatar ? window.SCAvatar.API_BASE : 'http://localhost:8088';
    // http://localhost:8088 -> ws://localhost:8088
    var WS_BASE = API_BASE.replace(/^http/i, 'ws');
    // 历史消息：与 /chat/sessions 同一套 ChatController
    var HISTORY_API = API_BASE + '/chat/history';
    var SEND_API = API_BASE + '/user/chat';
    var READ_API = API_BASE + '/chat/read';
    var GOODS_API = API_BASE + '/goods/detail';
    var MAX_LEN = 500;

    var EMOJIS = [
        '😀', '😄', '😁', '😊', '🙂', '😉', '😍', '🥰',
        '😘', '😜', '🤔', '😅', '😂', '🤣', '😭', '😢',
        '😡', '😴', '👍', '👌', '🙏', '💪', '👋', '🎉',
        '❤️', '💔', '🔥', '⭐', '✅', '❌', '📦', '💰'
    ];

    var query = new URLSearchParams(window.location.search);
    var peerId = toInt(query.get('otherId') || query.get('peerId') || query.get('userId'));
    var goodsId = toInt(query.get('goodsId') || query.get('id'));
    var peerName = (query.get('name') || '').trim();
    var peerAvatar = (query.get('avatar') || '').trim();

    var token = localStorage.getItem('token') || '';
    var me = null;
    // 当前登录用户 ID（myId）：判断消息气泡在左（对方）还是右（自己）的唯一依据
    var myId = 0;
    // 被 main.html 用 iframe 嵌入时，复用主框架的 WebSocket，避免同账号两条连接互相顶掉
    var embedded = window.parent && window.parent !== window;
    // 后端 sendMessage 要求 receiverId 与 goodsId 同时非空，缺一个就不允许发送
    var canSend = peerId > 0 && goodsId > 0;

    var els = {};
    var lastDateKey = '';
    var renderedIds = {}; // 已渲染的消息 ID，避免历史记录和 WebSocket 推送重复渲染
    var toastTimer = null;
    var socket = null;
    var reconnectTimer = null;
    var reconnectDelay = 2000;
    var reconnectCount = 0;
    var manualClose = false;
    var hasConnected = false;
    var redirecting = false;
    var parentAnswered = false; // 父页面是否已回应 WebSocket 状态

    /* ==================== 启动 ==================== */
    cacheDom();

    if (!token) {
        showToast('登录状态已失效，正在跳转登录页…');
        window.setTimeout(redirectToLogin, 900);
        return;
    }

    me = readCurrentUser();
    myId = me.id;

    // 被嵌入时（消息页右侧面板等）去掉外层留白，直接铺满容器
    if (embedded) document.body.classList.add('is-embedded');

    init();

    function init() {
        bindEvents();
        buildEmojiPanel();
        renderPeerHeader();
        applyComposerState();
        updateScrollButtonPosition();
        loadGoodsChip();
        loadHistory();

        if (embedded) {
            // 主框架负责唯一的 WebSocket，本页只接收转发过来的消息和连接状态
            bindParentBridge();
            requestParentState();

            // 父页面迟迟没回应（例如直接打开本页），自己连一条作为兜底
            window.setTimeout(function () {
                if (!parentAnswered && !socket) connectWebSocket();
            }, 1500);
        } else {
            connectWebSocket();
        }
    }

    /* ==================== DOM 缓存 ==================== */
    function cacheDom() {
        els.backBtn = document.getElementById('back-btn');
        els.peerAvatar = document.getElementById('peer-avatar');
        els.peerName = document.getElementById('peer-name');
        els.peerStatus = document.getElementById('peer-status');
        els.statusText = document.getElementById('status-text');
        els.goodsChip = document.getElementById('goods-chip');
        els.goodsThumb = document.getElementById('goods-thumb');
        els.goodsTitle = document.getElementById('goods-title');
        els.goodsPrice = document.getElementById('goods-price');
        els.messageScroll = document.getElementById('message-scroll');
        els.messageList = document.getElementById('message-list');
        els.composer = document.querySelector('.composer');
        els.empty = document.getElementById('chat-empty');
        els.emptyTitle = document.getElementById('chat-empty-title');
        els.emptyDesc = document.getElementById('chat-empty-desc');
        els.starters = document.getElementById('chat-starters');
        els.scrollBottom = document.getElementById('scroll-bottom');
        els.msgInput = document.getElementById('msg-input');
        els.sendBtn = document.getElementById('send-btn');
        els.emojiBtn = document.getElementById('emoji-btn');
        els.emojiPanel = document.getElementById('emoji-panel');
        els.charCount = document.getElementById('composer-count');
        els.toast = document.getElementById('toast');
    }

    /* ==================== 头部信息 ==================== */
    function renderPeerHeader() {
        var name = peerName || (peerId ? '用户 ' + peerId : '聊天');
        els.peerName.textContent = name;
        fillAvatar(els.peerAvatar, peerAvatar, name, peerId || 1);

        if (!peerId) {
            setConnection('offline', '未选择聊天对象');
        }
    }

    function setConnection(state, text) {
        els.peerStatus.className = 'peer-status is-' + state;
        els.statusText.textContent = text;
    }

    /* ==================== 关联商品卡片 ==================== */
    function loadGoodsChip() {
        if (!goodsId) return;

        fetch(GOODS_API + '?id=' + encodeURIComponent(goodsId), { method: 'GET' })
            .then(function (response) {
                return response.json().catch(function () { return {}; });
            })
            .then(function (data) {
                if (!data || data.code !== 200 || !data.data) return;

                var goods = data.data;

                // 没传 name 时，如果聊天对象正是商品发布人，用发布人昵称补全头部名称
                if (!peerName && goods.userName && toInt(goods.userId) === peerId) {
                    peerName = goods.userName;
                    els.peerName.textContent = peerName;
                    fillAvatar(els.peerAvatar, peerAvatar, peerName, peerId);
                }

                var cover = '';
                if (goods.imageList && goods.imageList.length && goods.imageList[0].imageUrl) {
                    cover = goods.imageList[0].imageUrl;
                }
                if (cover) {
                    els.goodsThumb.onerror = function () {
                        this.style.display = 'none';
                    };
                    els.goodsThumb.src = window.getFullAvatarUrl
                        ? window.getFullAvatarUrl(cover)
                        : cover;
                } else {
                    els.goodsThumb.style.display = 'none';
                }

                els.goodsTitle.textContent = goods.name || ('商品 #' + goodsId);
                els.goodsPrice.textContent = goods.price != null ? '¥' + goods.price : '';
                els.goodsChip.href = '../goods/detail.html?id=' + encodeURIComponent(goodsId);
                els.goodsChip.hidden = false;
            })
            .catch(function () {
                // 商品信息拿不到时隐藏卡片，不影响正常聊天
            });
    }

    /* ==================== 历史消息 ==================== */
    function loadHistory() {
        if (!peerId) {
            showEmpty('还没有选择聊天对象', '请从商品详情页点击「联系卖家」进入聊天');
            return;
        }
        if (!goodsId) {
            showEmpty('无法加载聊天记录', '缺少关联商品信息，请从商品详情页「联系卖家」进入');
            return;
        }

        showEmpty('正在加载聊天记录…', '请稍候');

        fetch(HISTORY_API + '?otherId=' + encodeURIComponent(peerId) + '&goodsId=' + encodeURIComponent(goodsId), {
            method: 'GET',
            headers: { 'Authorization': token }
        })
            .then(function (response) {
                if (response.status === 401) return { code: 401 };
                return response.json().catch(function () { return {}; });
            })
            .then(function (data) {
                if (data && data.code === 401) {
                    onUnauthorized();
                    return;
                }
                if (data && data.code === 200 && Array.isArray(data.data)) {
                    renderHistory(data.data);
                    markConversationRead();
                    return;
                }
                // 历史记录拉取失败不影响继续聊天，只是看不到之前的消息
                showEmpty('聊天记录加载失败', (data && data.msg) || '可以直接发消息继续沟通');
                els.starters.hidden = !canSend;
            })
            .catch(function (error) {
                console.info('[chat] 历史消息加载失败：', error);
                showEmpty('聊天记录加载失败', '网络异常，可以直接发消息继续沟通');
                els.starters.hidden = !canSend;
            });
    }

    function renderHistory(list) {
        clearMessages();

        if (!list.length) {
            showHistoryEmpty();
            return;
        }

        els.empty.hidden = true;
        list.forEach(function (item) {
            appendMessage({
                id: item.id,
                senderId: item.senderId,
                content: item.content,
                createTime: item.createTime
            }, { silent: true });
        });
        scrollToBottom(true);
    }

    function showHistoryEmpty() {
        clearMessages();
        showEmpty('还没有聊天记录', '发条消息，打个招呼吧～');
        els.starters.hidden = !canSend;
    }

    function showEmpty(title, desc) {
        els.emptyTitle.textContent = title;
        els.emptyDesc.textContent = desc;
        els.empty.hidden = false;
    }

    function clearMessages() {
        els.messageList.innerHTML = '';
        lastDateKey = '';
        renderedIds = {};
    }

    /* ==================== 消息渲染 ==================== */
    function appendMessage(msg, options) {
        options = options || {};

        // 微信式去重：同一条消息可能既在历史记录里、又被 WebSocket 推一次，按 ID 只渲染一次
        var msgId = toInt(msg.id);
        if (msgId > 0) {
            if (renderedIds[msgId]) return null;
            renderedIds[msgId] = true;
        }

        els.empty.hidden = true;

        var nearBottom = isNearBottom();
        var date = parseTime(msg.createTime) || new Date();
        var key = dateKeyOf(date);

        if (key !== lastDateKey) {
            els.messageList.appendChild(buildDateDivider(date));
            lastDateKey = key;
        }

        var row = buildMessageRow(msg, date);
        els.messageList.appendChild(row);

        if (!options.silent && (nearBottom || msg.isSelf)) {
            scrollToBottom(false);
        }
        window.requestAnimationFrame(updateScrollButton);
        return row;
    }

    function buildMessageRow(msg, date) {
        // 核心视角判断：senderId === myId 是自己发的（右侧），否则是对方发的（左侧）。
        // 买卖双方看到的是同一份数据，但 myId 不同，气泡方向会自动翻转
        var isSelf = msg.isSelf === true || (myId > 0 && Number(msg.senderId) === myId);

        var row = document.createElement('div');
        row.className = 'msg-row ' + (isSelf ? 'is-self' : 'is-peer');
        if (msg.status === 'sending') row.classList.add('is-sending');
        if (msg.status === 'failed') row.classList.add('is-failed');

        var avatar = document.createElement('span');
        avatar.className = 'msg-avatar';
        fillAvatar(avatar, isSelf ? me.avatar : peerAvatar,
            isSelf ? me.name : (peerName || '对方'),
            isSelf ? me.id : peerId);
        row.appendChild(avatar);

        var body = document.createElement('div');
        body.className = 'msg-body';

        var bubble = document.createElement('div');
        bubble.className = 'bubble';
        // 必须用 textContent：消息内容由用户输入，拼接 HTML 会有 XSS 风险
        bubble.textContent = msg.content || '';
        body.appendChild(bubble);

        var meta = document.createElement('div');
        meta.className = 'msg-meta';

        var time = document.createElement('span');
        time.textContent = formatClock(date);
        meta.appendChild(time);

        if (msg.status === 'sending') {
            var state = document.createElement('span');
            state.className = 'msg-state';
            state.textContent = '发送中…';
            meta.appendChild(state);
        } else if (msg.status === 'failed') {
            meta.appendChild(createRetryButton(msg, row));
        }

        body.appendChild(meta);
        row.appendChild(body);
        return row;
    }

    function buildDateDivider(date) {
        var divider = document.createElement('div');
        divider.className = 'date-divider';
        var label = document.createElement('span');
        label.textContent = formatDivider(date);
        divider.appendChild(label);
        return divider;
    }

    function createRetryButton(msg, row) {
        var retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'msg-retry';
        retry.textContent = '发送失败，点击重发';
        retry.addEventListener('click', function () {
            row.remove();
            sendMessage(msg.content);
        });
        return retry;
    }

    function markSent(row) {
        if (!row) return;
        row.classList.remove('is-sending');
        var state = row.querySelector('.msg-state');
        if (state) state.remove();
    }

    function markFailed(row, msg) {
        if (!row) return;
        row.classList.remove('is-sending');
        row.classList.add('is-failed');

        var state = row.querySelector('.msg-state');
        if (state) state.remove();

        var meta = row.querySelector('.msg-meta');
        if (meta && !meta.querySelector('.msg-retry')) {
            meta.appendChild(createRetryButton(msg, row));
        }
    }

    function isNearBottom() {
        if (!els.messageScroll) return true;
        var distance = els.messageScroll.scrollHeight - els.messageScroll.scrollTop - els.messageScroll.clientHeight;
        return distance < 120;
    }

    function scrollToBottom(instant) {
        if (!els.messageScroll) return;
        window.requestAnimationFrame(function () {
            if (instant) {
                els.messageScroll.scrollTop = els.messageScroll.scrollHeight;
            } else {
                els.messageScroll.scrollTo({ top: els.messageScroll.scrollHeight, behavior: 'smooth' });
            }
            updateScrollButton();
        });
    }

    function updateScrollButton() {
        if (!els.messageScroll) return;
        var distance = els.messageScroll.scrollHeight - els.messageScroll.scrollTop - els.messageScroll.clientHeight;
        els.scrollBottom.hidden = distance < 160;
    }

    /* ==================== 发送消息 ==================== */
    function submitMessage() {
        var text = els.msgInput.value.trim();
        if (!text) return;

        if (!canSend) {
            showToast('缺少聊天对象或关联商品，暂不能发送');
            return;
        }
        if (peerId === me.id) {
            showToast('不能给自己发消息');
            return;
        }

        els.msgInput.value = '';
        syncComposer();
        els.msgInput.focus();
        sendMessage(text);
    }

    function sendMessage(text) {
        var msg = {
            senderId: me.id,
            content: text,
            createTime: nowString(),
            status: 'sending',
            isSelf: true
        };
        var row = appendMessage(msg);

        // receiverId 必须强制写“对方 ID”：URL 里的 otherId 才是本次会话的接收方。
        // 卖家回复时它就是买家的 ID，绝不能取 localStorage 里的自己
        var body = new URLSearchParams();
        body.append('receiverId', String(peerId));
        body.append('goodsId', String(goodsId));
        body.append('content', text);

        fetch(SEND_API, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
                'Authorization': token
            },
            body: body
        })
            .then(function (response) {
                if (response.status === 401) return { code: 401 };
                return response.json().catch(function () { return { code: response.status }; });
            })
            .then(function (data) {
                if (data && data.code === 200) {
                    markSent(row);
                    // 自己发出的消息不会经 WebSocket 推回来，这里主动通知主框架刷新会话列表
                    notifyParentSessionUpdated();
                    return;
                }
                if (data && data.code === 401) {
                    markFailed(row, msg);
                    onUnauthorized();
                    return;
                }
                markFailed(row, msg);
                showToast((data && data.msg) || '发送失败，请稍后重试');
            })
            .catch(function () {
                markFailed(row, msg);
                showToast('网络异常，消息未送达');
            });
    }

    /* ==================== 与主框架通信 ==================== */
    function bindParentBridge() {
        window.addEventListener('message', function (event) {
            if (event.origin !== window.location.origin) return;
            // 只接受直接父页面转发过来的消息（主框架 / 消息页）
            if (window.parent !== window && event.source !== window.parent) return;
            var data = event.data;
            if (!data || !data.type) return;

            if (data.type === 'sc:new-msg') {
                handleIncoming(data.payload);
                return;
            }
            if (data.type === 'sc:ws-state') {
                applyParentWsState(data.state);
            }
        });
    }

    // 子页面加载时主框架可能早就连上了，主动问一次当前状态
    function requestParentState() {
        try {
            window.parent.postMessage({ type: 'sc:need-ws-state' }, window.location.origin);
        } catch (error) {
            // 非主框架宿主时忽略
        }
    }

    function applyParentWsState(state) {
        parentAnswered = true;
        if (!peerId) return;
        if (state === 'online') {
            hasConnected = true;
            setConnection('online', '在线');
        } else if (state === 'offline') {
            setConnection('offline', hasConnected ? '连接已断开' : '未连接');
        } else {
            setConnection('connecting', '连接中…');
        }
    }

    // 进入会话、收到对方消息时调用：把该会话里对方发来的消息标为已读
    function markConversationRead() {
        if (!peerId || !goodsId || !token) return;

        var body = new URLSearchParams();
        body.append('otherId', String(peerId));
        body.append('goodsId', String(goodsId));

        fetch(READ_API, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
                'Authorization': token
            },
            body: body
        })
            .then(function (response) {
                if (response.status === 401) return { code: 401 };
                return response.json().catch(function () { return {}; });
            })
            .then(function (data) {
                if (data && data.code === 200) {
                    notifyParentSessionUpdated();
                } else if (data && data.code === 401) {
                    onUnauthorized();
                }
            })
            .catch(function () {
                // 标记已读失败不影响聊天，下次进入会话会再次标记
            });
    }

    // 让主框架刷新消息页的会话列表（自己发消息、已读数变化时）
    function notifyParentSessionUpdated() {
        if (!embedded) return;
        try {
            window.parent.postMessage({ type: 'sc:session-updated' }, window.location.origin);
        } catch (error) {
            // 忽略通信异常
        }
    }

    /* ==================== WebSocket ==================== */
    function connectWebSocket() {
        if (!peerId) return;
        if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;

        setConnection('connecting', '连接中…');

        try {
            // 浏览器 WebSocket 不能自定义请求头，Token 只能挂在 URL 上（后端已按此解析）
            socket = new WebSocket(WS_BASE + '/ws/chat?token=' + encodeURIComponent(token));
        } catch (error) {
            scheduleReconnect();
            return;
        }

        socket.onopen = function () {
            hasConnected = true;
            reconnectDelay = 2000;
            reconnectCount = 0;
            setConnection('online', '在线');
        };

        socket.onmessage = function (event) {
            var data;
            try {
                data = JSON.parse(event.data);
            } catch (error) {
                return;
            }
            handleIncoming(data);
        };

        socket.onerror = function () {
            // 出错后一定会触发 onclose，重连逻辑统一放在 onclose 里
        };

        socket.onclose = function (event) {
            socket = null;
            if (manualClose) return;

            // 1000 是服务端主动关闭：Token 无效，或同账号在别的标签页登录把这条连接顶掉了。
            // 这两种情况重连只会互相踢，直接停下来
            if (event && event.code === 1000) {
                setConnection('offline', hasConnected ? '连接已断开' : '连接失败，请重新登录');
                return;
            }
            scheduleReconnect();
        };
    }

    function scheduleReconnect() {
        if (reconnectTimer) return;

        if (reconnectCount >= 5) {
            setConnection('offline', '连接失败，请刷新重试');
            return;
        }

        reconnectCount += 1;
        setConnection('connecting', '连接断开，正在重连…');

        reconnectTimer = window.setTimeout(function () {
            reconnectTimer = null;
            connectWebSocket();
        }, reconnectDelay);
        reconnectDelay = Math.min(reconnectDelay * 1.6, 15000);
    }

    function handleIncoming(data) {
        if (!data || data.type !== 'newMsg') return;

        var from = toInt(data.senderId);
        var fromGoodsId = toInt(data.goodsId);

        // 当前页面只展示一个会话：对方 ID 和商品 ID 都对不上就不渲染
        if (from !== peerId) {
            showToast('收到一条新消息');
            return;
        }
        if (fromGoodsId && goodsId && fromGoodsId !== goodsId) {
            showToast('收到一条其他商品的消息');
            return;
        }

        var nearBottom = isNearBottom();
        // 对方推来的消息一律渲染在左侧（isSelf=false）
        appendMessage({
            id: data.id,
            senderId: from,
            content: data.content || '',
            createTime: data.createTime,
            isSelf: false
        });
        if (!nearBottom) showToast('收到一条新消息');

        // 用户正开着这个会话，收到即是已读，同时让消息页刷新未读数
        markConversationRead();
    }

    /* ==================== 输入区交互 ==================== */
    function applyComposerState() {
        if (canSend) return;

        els.msgInput.disabled = true;
        els.msgInput.placeholder = peerId ? '缺少关联商品，暂不能发送消息' : '请从商品详情页进入聊天';
        els.sendBtn.disabled = true;
        els.starters.hidden = true;
    }

    function syncComposer() {
        if (!els.msgInput || els.msgInput.disabled) {
            els.sendBtn.disabled = true;
            return;
        }

        var length = els.msgInput.value.length;
        els.charCount.textContent = length + '/' + MAX_LEN;
        els.charCount.classList.toggle('is-warn', length > MAX_LEN - 50);
        els.sendBtn.disabled = els.msgInput.value.trim().length === 0;
        autoResizeInput();
    }

    function autoResizeInput() {
        var input = els.msgInput;
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 120) + 'px';
        updateScrollButtonPosition();
    }

    // 输入框长高后，回到底部按钮要跟着往上挪，避免压住输入区
    function updateScrollButtonPosition() {
        if (!els.composer || !els.scrollBottom) return;
        els.scrollBottom.style.bottom = (els.composer.offsetHeight + 14) + 'px';
    }

    function insertAtCursor(text) {
        var input = els.msgInput;
        if (!input || input.disabled) return;

        var value = input.value || '';
        var start = input.selectionStart || 0;
        var end = input.selectionEnd || 0;
        var room = MAX_LEN - value.length;

        if (room <= 0) return;
        if (text.length > room) text = text.slice(0, room);

        input.value = value.slice(0, start) + text + value.slice(end);
        var pos = start + text.length;
        input.setSelectionRange(pos, pos);
        input.focus();
        syncComposer();
    }

    function buildEmojiPanel() {
        EMOJIS.forEach(function (emoji) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'emoji-item';
            btn.textContent = emoji;
            btn.addEventListener('click', function () {
                insertAtCursor(emoji);
            });
            els.emojiPanel.appendChild(btn);
        });
    }

    /* ==================== 事件绑定 ==================== */
    function bindEvents() {
        els.sendBtn.addEventListener('click', submitMessage);

        els.msgInput.addEventListener('input', syncComposer);
        els.msgInput.addEventListener('keydown', function (event) {
            if (event.key !== 'Enter' || event.shiftKey) return;
            // 中文输入法选词时的回车不算发送
            if (event.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            submitMessage();
        });

        els.emojiBtn.addEventListener('click', function (event) {
            event.stopPropagation();
            els.emojiPanel.hidden = !els.emojiPanel.hidden;
        });
        document.addEventListener('click', function (event) {
            if (els.emojiPanel.hidden) return;
            if (els.emojiPanel.contains(event.target) || els.emojiBtn.contains(event.target)) return;
            els.emojiPanel.hidden = true;
        });
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') els.emojiPanel.hidden = true;
        });

        els.scrollBottom.addEventListener('click', function () {
            scrollToBottom(false);
        });
        els.messageScroll.addEventListener('scroll', updateScrollButton);

        els.backBtn.addEventListener('click', goBack);

        els.starters.addEventListener('click', function (event) {
            var chip = event.target.closest('.starter-chip');
            if (!chip) return;
            els.msgInput.value = chip.textContent;
            syncComposer();
            els.msgInput.focus();
        });

        // 关闭页面前主动断开，避免后端把死连接留在在线表里
        window.addEventListener('beforeunload', function () {
            manualClose = true;
            if (socket) socket.close();
        });
    }

    function goBack() {
        // 嵌在消息页右侧时不是独立页面：通知父页面关掉聊天面板、回到会话列表
        if (embedded) {
            try {
                window.parent.postMessage({ type: 'sc:back-to-list' }, window.location.origin);
                return;
            } catch (error) {
                // 父页面不在同源时退回普通逻辑
            }
        }

        // 从商品详情页跳进来时优先回上一页；直接打开本页时回商品详情或消息页
        if (window.history.length > 1) {
            window.history.back();
            return;
        }
        location.href = goodsId
            ? '../goods/detail.html?id=' + encodeURIComponent(goodsId)
            : '../message/message.html';
    }

    /* ==================== 工具函数 ==================== */
    function readCurrentUser() {
        var info = {};
        try {
            info = JSON.parse(localStorage.getItem('userInfo') || '{}') || {};
        } catch (error) {
            info = {};
        }

        var id = toInt(info.id || localStorage.getItem('userId')) || readUserIdFromToken(token);
        return {
            id: id,
            name: info.name || localStorage.getItem('userName') || '我',
            avatar: info.avatar || localStorage.getItem('userAvatar') || ''
        };
    }

    // userInfo 没存 id 时，从 JWT 的 payload 里兜底取 userId（只解析不验签，后端仍会校验 Token）
    function readUserIdFromToken(jwt) {
        try {
            var payload = jwt.split('.')[1];
            if (!payload) return 0;
            var base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
            while (base64.length % 4) base64 += '=';
            var json = JSON.parse(window.atob(base64));
            return toInt(json.userId);
        } catch (error) {
            return 0;
        }
    }

    function fillAvatar(el, path, name, id) {
        el.textContent = '';
        el.classList.remove('tone-0', 'tone-1', 'tone-2', 'tone-3', 'tone-4', 'tone-5');
        el.classList.add('tone-' + (Math.abs(toInt(id)) % 6));

        var url = path && window.getFullAvatarUrl ? window.getFullAvatarUrl(path) : '';
        if (!url) {
            el.textContent = initial(name);
            return;
        }

        var img = document.createElement('img');
        img.alt = name || '头像';
        img.onerror = function () {
            img.remove();
            el.textContent = initial(name);
        };
        img.src = url;
        el.appendChild(img);
    }

    // “买家 · 小林” 取最后一段的首字作为头像占位
    function initial(name) {
        var text = (name || '?').trim();
        var parts = text.split(/[·\s]+/).filter(Boolean);
        if (parts.length) text = parts[parts.length - 1];
        return text.charAt(0) || '?';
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

    function dateKeyOf(date) {
        return date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate();
    }

    function formatDivider(date) {
        var now = new Date();
        var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        var target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        var diff = Math.round((today - target) / 86400000);

        if (diff === 0) return '今天';
        if (diff === 1) return '昨天';
        if (date.getFullYear() === now.getFullYear()) {
            return (date.getMonth() + 1) + '月' + date.getDate() + '日';
        }
        return date.getFullYear() + '年' + (date.getMonth() + 1) + '月' + date.getDate() + '日';
    }

    function formatClock(date) {
        return pad(date.getHours()) + ':' + pad(date.getMinutes());
    }

    function nowString() {
        var date = new Date();
        return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
            + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds());
    }

    function pad(number) {
        return number < 10 ? '0' + number : String(number);
    }

    function toInt(value) {
        var number = parseInt(value, 10);
        return isNaN(number) || number < 0 ? 0 : number;
    }

    function showToast(message) {
        if (!els.toast) return;
        els.toast.textContent = message;
        els.toast.classList.add('show');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function () {
            els.toast.classList.remove('show');
        }, 2000);
    }

    function onUnauthorized() {
        if (redirecting) return;
        redirecting = true;
        showToast('登录已过期，正在跳转登录页…');
        window.setTimeout(redirectToLogin, 900);
    }

    function redirectToLogin() {
        var loginUrl = new URL('../login/login.html', location.href).href;
        try {
            // 可能嵌了两层 iframe（main -> message -> chat），必须让最外层跳转
            if (window.top && window.top !== window) {
                window.top.location.href = loginUrl;
            } else {
                location.href = loginUrl;
            }
        } catch (error) {
            location.href = loginUrl;
        }
    }
})();
