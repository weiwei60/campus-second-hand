/**
 * 我的页交互
 * - 登录状态校验（登录信息由 login.js 写入 localStorage）
 * - 渲染用户名 / 角色
 * - 头像展示 + 点击上传（POST /user/avatar）
 * - 发布按钮交给 ../common/publish.js 统一处理
 * - 监听 goods:published 事件，同步“在售 / 我的发布”数量
 */
(function () {
    'use strict';

    // 版本标记：控制台看到这行说明加载的是最新脚本（排查浏览器缓存问题用）
    console.log('[home.js] 20261123a 我的收藏卡片流已加载');

    // 项目 application.yml 中 server.port = 8088，和登录、发布接口保持一致。
    // 如果后端端口发生变化，只需要改这一处。
    var API_BASE = 'http://localhost:8088';
    // 默认头像与域名拼接统一交给 ../common/avatar.js 的 getFullAvatarUrl 处理
    var DEFAULT_AVATAR_PATH = window.SCAvatar.DEFAULT_PATH;
    var DEFAULT_AVATAR = window.SCAvatar.DEFAULT_URL;

    // 从当前页面位置计算登录页地址，确保在 iframe 与独立打开时都正确
    var loginUrl = new URL('../login/login.html', location.href).href;
    var token = localStorage.getItem('token');
    var userName = localStorage.getItem('userName') || '';
    var role = localStorage.getItem('role') || 'user';

    function redirect(url) {
        try {
            // 在 iframe 中时让整个主框架跳转，而不是只把登录页塞进内容区
            if (window.parent && window.parent !== window) {
                window.parent.location.href = url;
            } else {
                window.location.href = url;
            }
        } catch (e) {
            window.location.href = url;
        }
    }

    // 未登录：提示后回到登录页
    if (!token) {
        if (window.SCPublish) {
            window.SCPublish.toast('登录状态已失效，正在跳转登录页...');
        }
        window.setTimeout(function () {
            redirect(loginUrl);
        }, 900);
        return;
    }

    /* ---------------- localStorage 中的用户信息 ---------------- */
    // login.js 登录成功后会把完整用户信息存进 userInfo；userAvatar 是旧版本单独保存头像的 key，继续兼容
    function readUserInfo() {
        try {
            return JSON.parse(localStorage.getItem('userInfo') || '{}') || {};
        } catch (e) {
            return {};
        }
    }

    function saveUserInfo(patch) {
        var info = readUserInfo();
        Object.keys(patch).forEach(function (key) {
            if (patch[key] !== undefined && patch[key] !== null) {
                info[key] = patch[key];
            }
        });
        localStorage.setItem('userInfo', JSON.stringify(info));
        return info;
    }

    /* ---------------- 渲染用户信息 ---------------- */
    var displayName = userName || '神秘买家';
    document.getElementById('display-name').textContent = displayName;

    var roleEl = document.getElementById('user-role');
    if (role === 'admin') {
        roleEl.textContent = '超级管理员';
        roleEl.classList.add('is-admin');
    }

    /* ---------------- 头像展示与上传 ---------------- */
    function onReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback);
        } else {
            callback();
        }
    }

    onReady(initAvatar);

    function initAvatar() {
        const avatarImg = document.getElementById('avatar-img');
        const fileInput = document.getElementById('avatar-file-input');
        if (!avatarImg || !fileInput) return;

        let isUploading = false;

        // 1. 先用 localStorage 缓存快速渲染，避免等接口时头像空着（null 由 getFullAvatarUrl 兜底）
        applyAvatar(avatarImg, readUserInfo().avatar || localStorage.getItem('userAvatar'));

        // 2. 再向后端拉取最新用户信息，换浏览器 / 换设备也能拿到真实头像
        loadUserInfo();

        // 头像地址失效（文件被删、端口变化等）时回退默认头像，避免一直显示破图
        avatarImg.addEventListener('error', function () {
            if (avatarImg.dataset.fallback === '1') return; // 默认头像也加载失败时不再重试
            avatarImg.dataset.fallback = '1';
            avatarImg.src = DEFAULT_AVATAR;
            localStorage.removeItem('userAvatar');
            saveUserInfo({ avatar: DEFAULT_AVATAR_PATH });
        });

        // 3. 点击头像，打开文件选择框
        avatarImg.addEventListener('click', function () {
            if (!isUploading) fileInput.click();
        });

        // 4. 选择文件后校验并上传
        fileInput.addEventListener('change', function () {
            var file = fileInput.files && fileInput.files[0];
            if (!file) return;

            // 类型校验：必须是图片
            if (!file.type || file.type.indexOf('image/') !== 0) {
                alert('请选择图片文件（JPG、PNG、GIF 等）');
                fileInput.value = '';
                return;
            }

            // 大小校验：最大 2MB
            if (file.size > 20 * 1024 * 1024) {
                alert('图片太大了，请上传小于 20MB 的图片！');
                fileInput.value = '';
                return;
            }

            uploadAvatar(file);
        });

        // 从后端获取当前登录用户信息（含 avatar），用于头像回显
        function loadUserInfo() {
            fetch(API_BASE + '/user/info', {
                method: 'GET',
                headers: {
                    'Authorization': token
                }
            })
                .then(function (response) {
                    return response.json()
                        .catch(function () { return {}; })
                        .then(function (data) {
                            return { status: response.status, data: data || {} };
                        });
                })
                .then(function (result) {
                    // Token 过期时不打断浏览，继续展示缓存头像
                    if (result.status === 401) return;

                    var data = result.data;
                    if (data.code !== 200 || !data.data) return;

                    var user = data.data;
                    if (user.name) {
                        displayName = user.name;
                        document.getElementById('display-name').textContent = user.name;
                        localStorage.setItem('userName', user.name);
                    }
                    if (user.role) {
                        role = user.role;
                        localStorage.setItem('role', user.role);
                    }

                    // 规则 2：历史老用户 avatar 为 null 时，前端自动兜底默认头像
                    var avatarPath = user.avatar;
                    if (!avatarPath) {
                        avatarPath = DEFAULT_AVATAR_PATH;
                    }
                    saveUserInfo({
                        id: user.id,
                        name: user.name,
                        phone: user.phone,
                        role: user.role,
                        avatar: avatarPath
                    });

                    applyAvatar(avatarImg, avatarPath);
                    syncTopbarAvatar(getFullAvatarUrl(avatarPath), avatarPath);
                })
                .catch(function (error) {
                    // 接口异常不影响本地缓存头像的展示
                    console.warn('获取用户信息失败：', error);
                });
        }

        // 统一设置头像地址：avatar 为 null 时由 getFullAvatarUrl 兜底默认头像，
        // withTimestamp = true 时追加时间戳，防止浏览器缓存旧头像
        function applyAvatar(img, avatar, withTimestamp) {
            var url = getFullAvatarUrl(avatar, withTimestamp);
            img.dataset.fallback = '';
            img.src = url;
            return url;
        }

        function uploadAvatar(file) {
            if (isUploading) return;
            isUploading = true;

            // 上传期间降低透明度、禁止重复点击
            avatarImg.style.opacity = '.6';
            avatarImg.style.pointerEvents = 'none';

            var formData = new FormData();
            formData.append('file', file);

            fetch(API_BASE + '/user/avatar', {
                method: 'POST',
                headers: {
                    // 千万不要手动设置 Content-Type，浏览器会自动生成 multipart 边界
                    'Authorization': token
                },
                body: formData
            })
                .then(function (response) {
                    return response.json()
                        .catch(function () { return {}; })
                        .then(function (data) {
                            return { status: response.status, data: data || {} };
                        });
                })
                .then(function (result) {
                    if (result.status === 401) {
                        alert('登录已过期，请重新登录');
                        redirect(loginUrl);
                        return;
                    }

                    var data = result.data;
                    if (data.code !== 200) {
                        alert('上传失败：' + (data.msg || '请稍后再试'));
                        return;
                    }

                    // 兼容两种返回格式：{ data: "/upload/xxx.jpg" } 或 { newAvatarUrl: "/upload/xxx.jpg" }
                    var avatarPath = data.data || data.newAvatarUrl;
                    if (!avatarPath) {
                        alert('上传成功，但服务端没有返回头像地址');
                        return;
                    }

                    // 拼上时间戳，防止浏览器缓存旧头像
                    var fullUrl = applyAvatar(avatarImg, avatarPath, true);

                    // 只保存相对路径：后端端口/域名变化时也能重新拼出正确地址
                    localStorage.setItem('userAvatar', avatarPath);
                    localStorage.removeItem('avatar'); // 清理旧版本使用的 key
                    // 同步更新 userInfo，保证刷新页面后头像不变
                    saveUserInfo({ avatar: avatarPath });

                    // 通知主框架同步右上角头像
                    syncTopbarAvatar(fullUrl, avatarPath);

                    showToast('头像更新成功！');
                })
                .catch(function (error) {
                    console.error('头像上传失败：', error);
                    alert('网络错误，请稍后再试');
                })
                .finally(function () {
                    isUploading = false;
                    avatarImg.style.opacity = '';
                    avatarImg.style.pointerEvents = '';
                    fileInput.value = ''; // 清空 input，允许再次选择同一张图片
                });
        }

        // 把最新头像同步给主框架顶栏（home.html 在 iframe 中时才有父窗口）
        // url 是带时间戳的完整地址，path 是入库的相对路径，主框架用它回写 localStorage
        function syncTopbarAvatar(url, path) {
            try {
                if (window.parent && window.parent !== window) {
                    window.parent.postMessage({ type: 'sc:avatar-updated', url: url, path: path || '' }, '*');
                }
            } catch (e) {
            }
        }

        function showToast(message) {
            if (window.SCPublish && window.SCPublish.toast) {
                window.SCPublish.toast(message);
            } else {
                alert(message);
            }
        }
    }

    /* ---------------- 我的发布：数字同步 + 卡片流展示 ---------------- */
    var onlineEl = document.getElementById('stat-online');
    var menuCountEl = document.getElementById('menu-publish-count');
    var panelEl = document.getElementById('my-goods-panel');
    var gridEl = document.getElementById('my-goods-grid');
    var totalEl = document.getElementById('my-goods-total');
    var tipEl = document.getElementById('my-goods-tip');

    // 价格格式化：整数不显示小数
    function formatPrice(value) {
        var num = Number(value);
        if (!isFinite(num)) return '--';
        return num % 1 === 0 ? String(num) : num.toFixed(2);
    }

    // 构建单张“我的发布”卡片：第一张图片 + 标题 + 价格
    function buildMyGoodsItem(goods) {
        var item = document.createElement('a');
        item.className = 'my-goods-item';
        item.href = '../goods/detail.html?id=' + encodeURIComponent(goods.id);
        item.target = '_top';

        var thumb = document.createElement('div');
        thumb.className = 'my-goods-thumb';
        var cover = document.createElement('img');
        cover.alt = goods.name || '商品图片';
        cover.loading = 'lazy';
        var firstImage = (goods.imageList && goods.imageList.length) ? goods.imageList[0].imageUrl : '';
        cover.src = resolveImageUrl(firstImage);
        cover.addEventListener('error', function () {
            // 图片不存在时退回默认图
            cover.src = window.SCImage.DEFAULT_URL;
        });
        thumb.appendChild(cover);

        var info = document.createElement('div');
        info.className = 'my-goods-info';

        var name = document.createElement('h3');
        name.className = 'my-goods-name';
        name.textContent = goods.name || '未命名商品';

        var price = document.createElement('span');
        price.className = 'my-goods-price';
        price.textContent = '¥ ' + formatPrice(goods.price);

        info.appendChild(name);
        info.appendChild(price);
        item.appendChild(thumb);
        item.appendChild(info);

        return item;
    }

    // 渲染“我的发布”卡片流
    function renderMyGoods(list) {
        gridEl.innerHTML = '';

        list.forEach(function (goods) {
            gridEl.appendChild(buildMyGoodsItem(goods));
        });

        tipEl.hidden = list.length !== 0;
    }

    // 数字同步：菜单右侧红色数字 + 顶部“在售”统计 + 面板标题
    function syncGoodsCount(count) {
        menuCountEl.textContent = String(count);
        onlineEl.textContent = String(count);
        totalEl.textContent = '共 ' + count + ' 件';
    }

    // 请求 /goods/myList：进入页面时调一次，发布成功后也会再调
    function loadMyGoods() {
        fetch(API_BASE + '/goods/myList', {
            method: 'GET',
            headers: {
                'Authorization': token
            }
        })
            .then(function (response) {
                return response.json()
                    .catch(function () { return {}; })
                    .then(function (data) {
                        return { status: response.status, data: data || {} };
                    });
            })
            .then(function (result) {
                // Token 过期时不打断浏览
                if (result.status === 401) return;

                var data = result.data;
                if (data.code !== 200) return;

                var list = Array.isArray(data.data) ? data.data : [];
                syncGoodsCount(list.length);
                renderMyGoods(list);
            })
            .catch(function (error) {
                console.warn('加载我的发布失败：', error);
            });
    }

    // 展开 / 收起“我的发布”面板
    function toggleMyGoodsPanel() {
        var willOpen = panelEl.hidden;
        panelEl.hidden = !willOpen;
        if (willOpen) {
            hideOrdersPanel(); // 同一时间只展开一个列表，避免页面过长
            hideFavoritePanel();
            loadMyGoods(); // 每次展开都拉最新的列表
            panelEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    // 进入页面就先拉一次，保证“我的发布”红色数字实时同步
    loadMyGoods();

    // 发布成功后重新拉取，数量与卡片流保持同步
    window.addEventListener('goods:published', function () {
        loadMyGoods();
    });

    /* ---------------- 我买到的：订单卡片列表 ---------------- */
    var boughtStatEl = document.getElementById('stat-bought');
    var ordersPanelEl = document.getElementById('my-orders-panel');
    var ordersListEl = document.getElementById('my-orders-list');
    var ordersTotalEl = document.getElementById('my-orders-total');
    var ordersTipEl = document.getElementById('my-orders-tip');

    // 订单状态映射：0待付款（红） 1已付款（绿） 2已发货（蓝） 3已完成（灰） 4已取消（灰）
    var ORDER_STATUS_MAP = {
        0: { text: '待付款', className: 'is-pending' },
        1: { text: '已付款', className: 'is-paid' },
        2: { text: '已发货', className: 'is-shipped' },
        3: { text: '已完成', className: 'is-done' },
        4: { text: '已取消', className: 'is-cancel' }
    };

    // 构建单张订单卡片：顶部订单号 + 状态，中部商品图/名称/金额，底部待付款时才出现去支付
    function buildOrderCard(order) {
        var card = document.createElement('article');
        card.className = 'order-card';

        /* 顶部：订单号 + 状态文字 */
        var head = document.createElement('div');
        head.className = 'order-card-head';

        var noEl = document.createElement('span');
        noEl.className = 'order-no';
        noEl.textContent = '订单号：' + (order.orderNo || '--');

        var status = ORDER_STATUS_MAP[Number(order.status)] || { text: '未知状态', className: 'is-cancel' };
        var statusEl = document.createElement('span');
        statusEl.className = 'order-status ' + status.className;
        statusEl.textContent = status.text;

        head.appendChild(noEl);
        head.appendChild(statusEl);

        /* 中部：左侧商品首图，右侧名称 / 下单时间 / 总金额 */
        var body = document.createElement('div');
        body.className = 'order-card-body';

        var thumb = document.createElement('div');
        thumb.className = 'order-thumb';
        var cover = document.createElement('img');
        cover.alt = order.goodsName || '商品图片';
        cover.loading = 'lazy';
        // resolveImageUrl 由 common/image.js 提供，自动拼上 http://localhost:8088
        cover.src = resolveImageUrl(order.goodsImage);
        cover.addEventListener('error', function () {
            cover.src = window.SCImage.DEFAULT_URL; // 图片丢失时退回默认图
        });
        thumb.appendChild(cover);

        var info = document.createElement('div');
        info.className = 'order-info';

        var nameEl = document.createElement('h3');
        nameEl.className = 'order-goods-name';
        nameEl.textContent = order.goodsName || '商品已下架';

        var timeEl = document.createElement('p');
        timeEl.className = 'order-time';
        timeEl.textContent = '下单时间：' + (order.createTime || '--');

        var priceRow = document.createElement('p');
        priceRow.className = 'order-price-row';
        // formatPrice 只输出数字，拼 innerHTML 安全
        priceRow.innerHTML = '合计 <em>¥</em><strong>' + formatPrice(order.totalPrice) + '</strong>';

        info.appendChild(nameEl);
        info.appendChild(timeEl);
        info.appendChild(priceRow);

        body.appendChild(thumb);
        body.appendChild(info);

        card.appendChild(head);
        card.appendChild(body);

        /* 底部：仅待付款订单展示去支付 */
        if (Number(order.status) === 0) {
            var foot = document.createElement('div');
            foot.className = 'order-card-foot';

            var payBtn = document.createElement('button');
            payBtn.type = 'button';
            payBtn.className = 'order-pay-btn';
            payBtn.textContent = '去支付';
            payBtn.addEventListener('click', function () {
                notify('暂未接入微信支付');
            });

            foot.appendChild(payBtn);
            card.appendChild(foot);
        }

        return card;
    }

    // 渲染订单列表，同步“已买到”统计与标题数量
    function renderMyOrders(list) {
        ordersListEl.innerHTML = '';
        list.forEach(function (order) {
            ordersListEl.appendChild(buildOrderCard(order));
        });

        ordersTipEl.hidden = list.length !== 0;
        ordersTotalEl.textContent = '共 ' + list.length + ' 笔';
        if (boughtStatEl) boughtStatEl.textContent = String(list.length);
    }

    // 请求 /order/myBought：买家身份由后端从 Token 中解析
    function loadMyOrders() {
        fetch(API_BASE + '/order/myBought', {
            method: 'GET',
            headers: {
                'Authorization': token
            }
        })
            .then(function (response) {
                return response.json()
                    .catch(function () { return {}; })
                    .then(function (data) {
                        return { status: response.status, data: data || {} };
                    });
            })
            .then(function (result) {
                if (result.status === 401) {
                    redirect(loginUrl);
                    return;
                }

                var data = result.data;
                if (data.code !== 200) {
                    notify(data.msg || '订单加载失败，请稍后再试');
                    return;
                }

                renderMyOrders(Array.isArray(data.data) ? data.data : []);
            })
            .catch(function (error) {
                console.warn('加载我买到的失败：', error);
            });
    }

    function hideOrdersPanel() {
        if (ordersPanelEl) ordersPanelEl.hidden = true;
    }

    // 展开 / 收起“我买到的”：每次展开都重新拉最新订单
    function toggleMyOrdersPanel() {
        var willOpen = ordersPanelEl.hidden;
        ordersPanelEl.hidden = !willOpen;
        if (!willOpen) return;

        panelEl.hidden = true; // 收起“我的发布”，避免两个长列表叠在一起
        hideFavoritePanel();
        loadMyOrders();
        ordersPanelEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // 进入页面先拉一次，保证顶部“已买到”数字准确
    loadMyOrders();

    /* ---------------- 我的收藏：收藏商品卡片流 ---------------- */
    var favCountEl = document.getElementById('menu-favorite-count');
    var favPanelEl = document.getElementById('my-favorite-panel');
    var favGridEl = document.getElementById('my-favorite-grid');
    var favTotalEl = document.getElementById('my-favorite-total');
    var favTipEl = document.getElementById('my-favorite-tip');

    // 收藏卡片：复用“我的发布”卡片结构（首图 + 名称 + 价格），右上角叠加取消收藏星标
    function buildFavoriteItem(goods) {
        var item = buildMyGoodsItem(goods);
        item.classList.add('fav-card');

        var remove = document.createElement('span');
        remove.className = 'fav-remove';
        remove.setAttribute('role', 'button');
        remove.setAttribute('tabindex', '0');
        remove.title = '取消收藏';
        remove.textContent = '★';

        // 卡片本身是 <a>，取消收藏时必须阻止跳详情
        function removeFavorite(event) {
            event.preventDefault();
            event.stopPropagation();
            cancelFavorite(goods.id, item);
        }
        remove.addEventListener('click', removeFavorite);
        remove.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') removeFavorite(event);
        });

        item.appendChild(remove);
        return item;
    }

    // 取消收藏：DELETE /user/favorite?goodsId=xxx，成功后把卡片从列表移除
    function cancelFavorite(goodsId, cardEl) {
        fetch(API_BASE + '/user/favorite?goodsId=' + encodeURIComponent(goodsId), {
            method: 'DELETE',
            headers: {
                'Authorization': token
            }
        })
            .then(function (response) {
                return response.json()
                    .catch(function () { return {}; })
                    .then(function (data) {
                        return { status: response.status, data: data || {} };
                    });
            })
            .then(function (result) {
                if (result.status === 401) {
                    redirect(loginUrl);
                    return;
                }

                var data = result.data || {};
                if (data.code !== 200) {
                    notify(data.msg || '取消收藏失败，请稍后再试');
                    return;
                }

                if (cardEl && cardEl.parentNode) cardEl.parentNode.removeChild(cardEl);

                // 同步面板标题数量、菜单右侧数字与空状态提示
                var count = favGridEl.querySelectorAll('.fav-card').length;
                favTotalEl.textContent = '共 ' + count + ' 件';
                favTipEl.hidden = count !== 0;
                if (favCountEl) favCountEl.textContent = String(count);
                notify('已取消收藏');
            })
            .catch(function (error) {
                console.warn('取消收藏失败：', error);
                notify('网络异常，请稍后再试');
            });
    }

    // 渲染收藏卡片流
    function renderFavorites(list) {
        favGridEl.innerHTML = '';
        list.forEach(function (goods) {
            favGridEl.appendChild(buildFavoriteItem(goods));
        });

        favTipEl.hidden = list.length !== 0;
        favTotalEl.textContent = '共 ' + list.length + ' 件';
        if (favCountEl) favCountEl.textContent = String(list.length);
    }

    // 请求 /user/favorite/list：菜单数字初始化 + 每次展开面板都刷新
    function loadFavorites() {
        fetch(API_BASE + '/user/favorite/list', {
            method: 'GET',
            headers: {
                'Authorization': token
            }
        })
            .then(function (response) {
                return response.json()
                    .catch(function () { return {}; })
                    .then(function (data) {
                        return { status: response.status, data: data || {} };
                    });
            })
            .then(function (result) {
                // Token 过期时不打断浏览
                if (result.status === 401) return;

                var data = result.data || {};
                if (data.code !== 200) return;
                renderFavorites(Array.isArray(data.data) ? data.data : []);
            })
            .catch(function (error) {
                console.warn('加载我的收藏失败：', error);
            });
    }

    function hideFavoritePanel() {
        if (favPanelEl) favPanelEl.hidden = true;
    }

    // 展开 / 收起“我的收藏”：与发布、订单面板互斥，每次展开拉最新数据
    function toggleFavoritePanel() {
        var willOpen = favPanelEl.hidden;
        favPanelEl.hidden = !willOpen;
        if (!willOpen) return;

        panelEl.hidden = true;
        hideOrdersPanel();
        loadFavorites();
        favPanelEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // 进入页面先拉一次，保证菜单右侧收藏数字准确
    loadFavorites();

    /* ---------------- 设置：主面板 + 子面板（个人信息 / 账号安全 / 关于我们） ---------------- */
    var SETTINGS_VERSION = 'v1.0.0';

    var settingsOverlay = document.getElementById('settings-overlay');
    var settingsTitle = document.getElementById('settings-title');
    var settingsSubtitle = document.getElementById('settings-subtitle');
    var settingsBackBtn = document.getElementById('settings-back');
    var settingsPages = {
        main: document.getElementById('settings-main'),
        profile: document.getElementById('settings-profile'),
        security: document.getElementById('settings-security'),
        about: document.getElementById('settings-about')
    };
    var settingsMainName = document.getElementById('settings-main-name');
    var settingsMainVersion = document.getElementById('settings-main-version');

    var profileForm = document.getElementById('settings-profile-form');
    var profileNameInput = document.getElementById('settings-name');
    var profilePhoneInput = document.getElementById('settings-phone');
    var profileSaveBtn = document.getElementById('settings-profile-save');

    var securityForm = document.getElementById('settings-security-form');
    var securityOldPwdInput = document.getElementById('settings-old-password');
    var securityNewPwdInput = document.getElementById('settings-new-password');
    var securityConfirmPwdInput = document.getElementById('settings-confirm-password');
    var securitySaveBtn = document.getElementById('settings-security-save');

    // 每页对应的标题 / 副标题
    var SETTINGS_PAGE_META = {
        main: { title: '设置', subtitle: '管理你的账号与个人信息' },
        profile: { title: '修改个人信息', subtitle: '姓名会展示在个人主页，手机号用于登录' },
        security: { title: '账号安全', subtitle: '修改密码后需要重新登录' },
        about: { title: '关于我们', subtitle: '校园二手街' }
    };

    var currentSettingsPage = 'main';

    // 切换设置面板：main / profile / security / about，同时更新标题与返回按钮
    function showSettingsPage(name) {
        if (!settingsPages[name]) name = 'main';
        currentSettingsPage = name;

        Object.keys(settingsPages).forEach(function (key) {
            var page = settingsPages[key];
            if (!page) return;
            var active = key === name;
            page.hidden = !active;
            page.classList.toggle('is-active', active);
        });

        var meta = SETTINGS_PAGE_META[name];
        if (settingsTitle) settingsTitle.textContent = meta.title;
        if (settingsSubtitle) settingsSubtitle.textContent = meta.subtitle;
        // 主面板没有返回按钮
        if (settingsBackBtn) settingsBackBtn.hidden = name === 'main';
    }

    // 取当前缓存的姓名：userInfo → userName → 页面已渲染的姓名
    function readCurrentName() {
        var info = readUserInfo();
        var name = info.name || localStorage.getItem('userName') || '';
        if (!name) {
            name = (document.getElementById('display-name').textContent || '').trim();
            if (name === '加载中...') name = '';
        }
        return name;
    }

    // 打开设置：回到主面板，刷新列表上的姓名与版本号
    function openSettingsModal() {
        if (!settingsOverlay) return;

        if (settingsMainName) settingsMainName.textContent = readCurrentName() || '未设置';
        if (settingsMainVersion) settingsMainVersion.textContent = SETTINGS_VERSION;

        showSettingsPage('main');
        settingsOverlay.classList.add('is-open');
        document.body.classList.add('sc-modal-open');
    }

    function closeSettingsModal() {
        if (!settingsOverlay) return;
        settingsOverlay.classList.remove('is-open');
        document.body.classList.remove('sc-modal-open');
    }

    // 进入“修改个人信息”：从 localStorage 回显姓名、手机号
    function openProfilePage() {
        var info = readUserInfo();
        profileNameInput.value = readCurrentName();
        profilePhoneInput.value = info.phone || '';

        showSettingsPage('profile');
        window.setTimeout(function () {
            profileNameInput.focus();
            profileNameInput.select();
        }, 80);
    }

    // 进入“账号安全”：密码属于敏感信息，每次进入都清空
    function openSecurityPage() {
        securityOldPwdInput.value = '';
        securityNewPwdInput.value = '';
        securityConfirmPwdInput.value = '';

        showSettingsPage('security');
        window.setTimeout(function () {
            securityOldPwdInput.focus();
        }, 80);
    }

    // 轻提示：优先复用发布模块的 toast
    function notify(message) {
        if (window.SCPublish && window.SCPublish.toast) {
            window.SCPublish.toast(message);
        } else {
            alert(message);
        }
    }

    // 资料保存成功后同步本地缓存与页面上的姓名
    function applyProfile(name, phone) {
        displayName = name;
        document.getElementById('display-name').textContent = name;

        localStorage.setItem('userName', name);
        saveUserInfo({ name: name, phone: phone });

        // 本页在 iframe 中时，顺带更新主框架顶栏（同源可直接操作，跨域则忽略）
        try {
            if (window.parent && window.parent !== window) {
                var topName = window.parent.document.getElementById('topbar-name');
                if (topName) topName.textContent = name;
            }
        } catch (e) {
            /* 忽略跨域等异常 */
        }
    }

    // 统一提交：POST /user/updateInfo，后端没有 @RequestBody，必须提交表单格式
    function submitUserUpdate(params) {
        return fetch(API_BASE + '/user/updateInfo', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Authorization': token
            },
            body: params
        }).then(function (response) {
            return response.json()
                .catch(function () { return {}; })
                .then(function (data) {
                    return { status: response.status, data: data || {} };
                });
        });
    }

    // 保存姓名 / 手机号（与 UserServiceImpl.update 的校验规则保持一致）
    function saveProfile() {
        var name = profileNameInput.value.trim();
        var phone = profilePhoneInput.value.trim();

        if (!name) {
            notify('姓名不能为空');
            profileNameInput.focus();
            return;
        }
        if (name.length > 10) {
            notify('姓名最多 10 个字');
            profileNameInput.focus();
            return;
        }
        if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
            notify('手机号格式不对');
            profilePhoneInput.focus();
            return;
        }

        var info = readUserInfo();
        if (name === readCurrentName() && phone === (info.phone || '')) {
            notify('没有需要修改的内容');
            return;
        }

        // name / phone 对应 User 实体的字段
        var params = new URLSearchParams();
        params.append('name', name);
        if (phone) params.append('phone', phone);

        var originalText = profileSaveBtn.textContent;
        profileSaveBtn.disabled = true;
        profileSaveBtn.textContent = '保存中...';

        submitUserUpdate(params)
            .then(function (result) {
                if (result.status === 401) {
                    alert('登录已过期，请重新登录');
                    redirect(loginUrl);
                    return;
                }

                var data = result.data;
                if (data.code !== 200) {
                    notify(data.msg || '保存失败，请稍后再试');
                    return;
                }

                // 后端回传最新资料（不含密码），取不到时用输入值兜底
                var user = data.data || {};
                var savedName = user.name || name;
                applyProfile(savedName, user.phone || phone);
                if (settingsMainName) settingsMainName.textContent = savedName;
                closeSettingsModal();
                notify('保存成功');
            })
            .catch(function (error) {
                console.error('保存个人信息失败：', error);
                notify('网络异常，请稍后再试');
            })
            .finally(function () {
                profileSaveBtn.disabled = false;
                profileSaveBtn.textContent = originalText;
            });
    }

    // 修改密码：旧密码 + 新密码对应 PasswordDTO；成功后强制登出
    function savePassword() {
        var oldPassword = securityOldPwdInput.value;
        var newPassword = securityNewPwdInput.value;
        var confirmPassword = securityConfirmPwdInput.value;

        if (!oldPassword) {
            notify('请输入旧密码');
            securityOldPwdInput.focus();
            return;
        }
        if (!newPassword) {
            notify('请输入新密码');
            securityNewPwdInput.focus();
            return;
        }
        if (!/^[a-zA-Z0-9@%?]{8,}$/.test(newPassword)) {
            notify('密码只能包含字母、数字和 @%?，长度至少 8 位');
            securityNewPwdInput.focus();
            return;
        }
        if (newPassword !== confirmPassword) {
            notify('两次输入的新密码不一致');
            securityConfirmPwdInput.focus();
            return;
        }
        if (newPassword === oldPassword) {
            notify('新密码不能与旧密码相同');
            securityNewPwdInput.focus();
            return;
        }

        var params = new URLSearchParams();
        params.append('oldPassword', oldPassword);
        params.append('newPassword', newPassword);

        var originalText = securitySaveBtn.textContent;
        securitySaveBtn.disabled = true;
        securitySaveBtn.textContent = '提交中...';

        submitUserUpdate(params)
            .then(function (result) {
                if (result.status === 401) {
                    alert('登录已过期，请重新登录');
                    redirect(loginUrl);
                    return;
                }

                var data = result.data;
                if (data.code !== 200) {
                    notify(data.msg || '修改失败，请稍后再试');
                    return;
                }

                // 密码已变更：清除登录态并强制回到登录页
                localStorage.removeItem('token');
                localStorage.removeItem('userName');
                localStorage.removeItem('role');
                localStorage.removeItem('userInfo');
                localStorage.removeItem('userAvatar');

                notify('密码修改成功，请重新登录');
                window.setTimeout(function () {
                    redirect(loginUrl);
                }, 900);
            })
            .catch(function (error) {
                console.error('修改密码失败：', error);
                notify('网络异常，请稍后再试');
            })
            .finally(function () {
                securitySaveBtn.disabled = false;
                securitySaveBtn.textContent = originalText;
            });
    }

    if (settingsOverlay) {
        // 点击遮罩空白处 / 关闭按钮
        settingsOverlay.addEventListener('click', function (event) {
            if (event.target === settingsOverlay) {
                closeSettingsModal();
                return;
            }
            if (event.target.closest && event.target.closest('[data-settings-close]')) {
                closeSettingsModal();
            }
        });

        // 返回按钮：所有子面板都回到主面板
        if (settingsBackBtn) {
            settingsBackBtn.addEventListener('click', function () {
                showSettingsPage('main');
            });
        }

        // 主面板列表：点击 / 回车进入对应子面板
        document.querySelectorAll('[data-settings-target]').forEach(function (item) {
            function openTarget() {
                var target = item.dataset.settingsTarget;
                if (target === 'profile') {
                    openProfilePage();
                    return;
                }
                if (target === 'security') {
                    openSecurityPage();
                    return;
                }
                if (target === 'about') {
                    showSettingsPage('about');
                }
            }

            item.addEventListener('click', openTarget);
            item.addEventListener('keydown', function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openTarget();
                }
            });
        });

        // 两个子面板各自提交
        if (profileForm) {
            profileForm.addEventListener('submit', function (event) {
                event.preventDefault();
                saveProfile();
            });
        }
        if (securityForm) {
            securityForm.addEventListener('submit', function (event) {
                event.preventDefault();
                savePassword();
            });
        }

        // ESC：子面板先退回主面板，主面板再关闭
        document.addEventListener('keydown', function (event) {
            if (event.key !== 'Escape' || !settingsOverlay.classList.contains('is-open')) return;
            if (currentSettingsPage !== 'main') {
                showSettingsPage('main');
            } else {
                closeSettingsModal();
            }
        });
    }

    /* ---------------- 菜单点击 ---------------- */
    document.querySelectorAll('.menu-item').forEach(function (item) {
        item.setAttribute('tabindex', '0');
        item.setAttribute('role', 'button');

        function openMenu() {
            // “我的发布”菜单：展开卡片流
            if (item.dataset.label === '我的发布') {
                toggleMyGoodsPanel();
                return;
            }
            // “我买到的”菜单：展开订单卡片列表
            if (item.dataset.label === '我买到的') {
                toggleMyOrdersPanel();
                return;
            }
            // “我的收藏”菜单：展开收藏商品卡片流
            if (item.dataset.label === '我的收藏') {
                toggleFavoritePanel();
                return;
            }
            // “设置”菜单：打开设置大面板（基本资料 + 安全设置）
            if (item.dataset.label === '设置') {
                openSettingsModal();
                return;
            }
            if (window.SCPublish) {
                window.SCPublish.toast(item.dataset.label + '：功能开发中');
            }
        }

        item.addEventListener('click', openMenu);
        item.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openMenu();
            }
        });
    });

    /* ---------------- 退出登录 ---------------- */
    document.getElementById('logout-btn').addEventListener('click', function () {
        localStorage.removeItem('token');
        localStorage.removeItem('userName');
        localStorage.removeItem('role');
        localStorage.removeItem('userInfo');
        localStorage.removeItem('userAvatar');

        if (window.SCPublish) {
            window.SCPublish.toast('已安全退出');
        }

        window.setTimeout(function () {
            redirect(loginUrl);
        }, 600);
    });
})();
