/**
 * 发现页交互：后端分页查询 + 关键字模糊搜索
 *
 * 1. 页面加载后默认请求 /goods/list?pageNum=1&pageSize=30；
 * 2. 搜索框有内容时改请求 /goods/search?keyword=xxx&pageNum=..&pageSize=..；
 * 3. 每张卡片展示封面图（imageList[0].imageUrl，拼接后端域名）、标题、价格；
 * 4. 底部分页条显示“第 X 页 / 共 Y 页”，首页禁用“上一页”，末页禁用“下一页”；
 * 5. 发布成功后（共享脚本派发 goods:published）回到第一页并重新拉取列表。
 *
 * 依赖：../common/image.js（resolveImageUrl 拼接后端域名）、../common/publish.js（发布弹窗）
 */
(function () {
    'use strict';

    var API_BASE = window.SCImage.API_BASE;
    var DEFAULT_COVER = window.SCImage.DEFAULT_PATH;

    /* ---------------- 需要操作的 DOM 节点 ---------------- */
    var grid = document.getElementById('goods-grid');
    var empty = document.getElementById('empty-result');
    var loading = document.getElementById('goods-loading');
    var searchForm = document.getElementById('search-form');
    var searchInput = document.getElementById('search-input');
    var searchBtn = document.getElementById('search-btn');
    var prevBtn = document.getElementById('prev-btn');
    var nextBtn = document.getElementById('next-btn');
    var pageInfo = document.getElementById('page-info');

    /* ==================== 全局分页状态 ==================== */
    let currentPage = 1;      // 当前页码，从 1 开始
    let currentSize = 30;     // 每页 30 条，和后端 limit 的第二个参数一致
    let currentKeyword = '';  // 当前搜索关键字，空串表示“查询全部商品”
    let totalPages = 1;       // 总页数，拿到 total 后精确计算
    let requestSeq = 0;       // 请求序号：快速翻页/连续搜索时丢弃过期的响应，避免旧数据覆盖新数据

    /* ---------------- 工具函数 ---------------- */
    // 价格格式化：整数不显示小数，避免 ¥45.00 这种多余的小数位
    function formatPrice(value) {
        var num = Number(value);
        if (!isFinite(num)) return '--';
        return num % 1 === 0 ? String(num) : num.toFixed(2);
    }

    /* ---------------- 构建单个商品卡片 ---------------- */
    function buildGoodsCard(goods) {
        var card = document.createElement('a');
        card.className = 'goods-card';
        // 点击卡片进入详情页，带 ?id=xxx 参数
        card.href = '../goods/detail.html?id=' + encodeURIComponent(goods.id);
        card.target = '_top'; // 在 iframe 中时让整个主框架跳转

        // 1. 封面图：imageList 第一张，没有则显示默认图
        var thumb = document.createElement('div');
        thumb.className = 'goods-thumb';

        var cover = document.createElement('img');
        cover.alt = goods.name || '商品图片';
        cover.loading = 'lazy';
        var firstImage = (goods.imageList && goods.imageList.length) ? goods.imageList[0].imageUrl : '';
        cover.src = resolveImageUrl(firstImage);
        cover.addEventListener('error', function () {
            // 图片文件缺失时退回默认图，避免出现破图
            cover.src = API_BASE + DEFAULT_COVER;
        });
        thumb.appendChild(cover);

        // 2. 标题
        var title = document.createElement('h2');
        title.className = 'goods-title';
        title.textContent = goods.name || '未命名商品';

        // 3. 底部：价格 + 发布人名字
        var foot = document.createElement('div');
        foot.className = 'goods-foot';

        var price = document.createElement('span');
        price.className = 'goods-price';
        var currency = document.createElement('em');
        currency.textContent = '¥';
        price.appendChild(currency);
        price.appendChild(document.createTextNode(' ' + formatPrice(goods.price)));

        var seller = document.createElement('span');
        seller.className = 'goods-seller';
        seller.textContent = goods.userName || '匿名用户';

        foot.appendChild(price);
        foot.appendChild(seller);

        var body = document.createElement('div');
        body.className = 'goods-body';
        body.appendChild(title);
        body.appendChild(foot);

        card.appendChild(thumb);
        card.appendChild(body);

        return card;
    }

    /* ---------------- 渲染商品列表（列表/搜索统一入口） ---------------- */
    function renderGoodsList(list) {
        // 每次都先清空原网格，搜索结果的卡片直接覆盖渲染在“猜你喜欢”的位置上
        grid.innerHTML = '';

        for (var i = 0; i < list.length; i++) {
            grid.appendChild(buildGoodsCard(list[i]));
        }

        if (list.length !== 0) {
            empty.hidden = true;
            return;
        }

        // 当前页没有数据：有关键字时提示换个词，没关键字时提示先发布
        if (currentKeyword) {
            showEmptyState('没有找到“' + currentKeyword + '”相关的商品', '换个关键词试试，或者发布你的第一件闲置');
        } else {
            showEmptyState('没有找到相关商品', '换个关键词试试，或者发布你的第一件闲置');
        }
    }

    /* ---------------- 空状态提示（可动态换文案） ---------------- */
    function showEmptyState(title, tip) {
        var titleEl = empty.querySelector('p');
        var tipEl = empty.querySelector('span');
        if (titleEl) titleEl.textContent = title;
        if (tipEl) tipEl.textContent = tip;
        empty.hidden = false;
    }

    /* ---------------- 兼容后端两种返回结构 ----------------
     * /goods/search 返回 { list: [...], total: 100 }
     * /goods/list   目前返回数组 [...]
     * 这里统一成 { list, total }，total 为 null 表示后端没给总数
     */
    function normalizePayload(payload) {
        if (Array.isArray(payload)) {
            return { list: payload, total: null };
        }
        if (payload && Array.isArray(payload.list)) {
            var total = Number(payload.total);
            return { list: payload.list, total: isFinite(total) ? total : null };
        }
        return { list: [], total: null };
    }

    /* ---------------- 更新分页条与按钮状态 ---------------- */
    function updatePager(total, listLength) {
        if (total === null) {
            // 没有总数时用“本页是否满 30 条”推断是否还有下一页
            totalPages = listLength < currentSize ? currentPage : currentPage + 1;
        } else {
            totalPages = Math.max(1, Math.ceil(total / currentSize));
        }

        pageInfo.textContent = '第 ' + currentPage + ' 页 / 共 ' + totalPages + ' 页';

        // 第一页禁用“上一页”，最后一页禁用“下一页”
        prevBtn.disabled = currentPage <= 1;
        nextBtn.disabled = currentPage >= totalPages;
    }

    /* ---------------- 拼接请求地址 ----------------
     * 没关键字：/goods/list；有关键字：/goods/search
     */
    function buildRequestUrl() {
        var query = '?pageNum=' + currentPage + '&pageSize=' + currentSize;
        if (currentKeyword) {
            return API_BASE + '/goods/search' + query + '&keyword=' + encodeURIComponent(currentKeyword);
        }
        return API_BASE + '/goods/list' + query;
    }

    /* ==================== 统一的数据加载函数 ==================== */
    function loadGoods() {
        var seq = ++requestSeq; // 本次请求的序号

        loading.hidden = false;
        empty.hidden = true;

        // 带 Token：/goods/search 需要登录校验，/goods/list 允许匿名
        var token = localStorage.getItem('token');
        var headers = {};
        if (token) {
            headers['Authorization'] = token;
        }

        fetch(buildRequestUrl(), { method: 'GET', headers: headers })
            .then(function (response) {
                return response.json()
                    .catch(function () { return {}; })
                    .then(function (data) {
                        return { status: response.status, data: data };
                    });
            })
            .then(function (result) {
                // 已经有更新的请求发出，本次响应直接丢弃
                if (seq !== requestSeq) return;

                var data = result.data || {};

                if (result.status === 401) {
                    // 未登录 / Token 过期：把后端提示直接展示出来，不能伪装成“没有商品”
                    showEmptyState('请先登录', data.msg || '登录后才能搜索商品');
                    updatePager(null, 0);
                    return;
                }
                if (data.code !== 200) {
                    // 后端业务失败（例如 500）：同样显示真实原因，方便排查
                    showEmptyState('加载失败', data.msg || '请稍后再试');
                    updatePager(null, 0);
                    return;
                }

                // 搜索返回 { list, total }；列表接口返回数组，这里统一解析 data.data
                var payload = normalizePayload(data.data);

                // /goods/list 不返回总数，只能试探着往后翻：翻到空页时退回上一页，
                // 避免出现“第 2 页没数据”却显示空状态的怪现象
                if (payload.list.length === 0 && currentPage > 1) {
                    currentPage -= 1;
                    loadGoods();
                    return;
                }

                renderGoodsList(payload.list);
                updatePager(payload.total, payload.list.length);
            })
            .catch(function (error) {
                if (seq !== requestSeq) return;
                console.error('加载商品列表失败：', error);
                showEmptyState('加载失败', '网络异常，请稍后再试');
                updatePager(null, 0);
            })
            .finally(function () {
                // 只有最后一次请求才能关掉加载提示
                if (seq === requestSeq) {
                    loading.hidden = true;
                }
            });
    }

    /* ==================== 搜索事件 ==================== */
    function applySearch() {
        var keyword = searchInput.value.trim();

        // 关键字没变化且已经在第一页时，不重复请求
        if (keyword === currentKeyword && currentPage === 1) {
            return;
        }

        currentKeyword = keyword;
        currentPage = 1; // 搜索后永远从第一页开始
        loadGoods();
    }

    // 点击搜索按钮
    searchBtn.addEventListener('click', function (event) {
        event.preventDefault(); // 阻止表单默认提交，统一走 applySearch
        applySearch();
    });

    // 输入框回车
    searchInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
            event.preventDefault();
            applySearch();
        }
    });

    // 表单提交兜底（例如点击清除按钮后按回车）
    searchForm.addEventListener('submit', function (event) {
        event.preventDefault();
        applySearch();
    });

    // 清空搜索框（点 type=search 自带的 × 或手动删空）后，自动回退到“全部商品”
    function resetToAllGoods() {
        if (searchInput.value.trim() !== '') return;
        if (currentKeyword === '' && currentPage === 1) return;
        currentKeyword = '';
        currentPage = 1;
        loadGoods();
    }

    // search 事件：点击输入框右侧的清除按钮时触发
    searchInput.addEventListener('search', resetToAllGoods);

    // 只在内容被清空时自动回退，打字过程中不请求
    searchInput.addEventListener('input', function () {
        if (!searchInput.value) {
            resetToAllGoods();
        }
    });

    /* ==================== 分页事件 ==================== */
    // 上一页：只在当前页大于 1 时生效
    prevBtn.addEventListener('click', function () {
        if (currentPage <= 1) return;
        currentPage -= 1;
        loadGoods();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 下一页：只在还有下一页时生效
    nextBtn.addEventListener('click', function () {
        if (currentPage >= totalPages) return;
        currentPage += 1;
        loadGoods();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    /* ==================== 页面初始化 ==================== */
    loadGoods();

    /* ---------------- 发布成功后刷新列表 ---------------- */
    window.addEventListener('goods:published', function () {
        // 新发布的商品一定排在最新一页的最前面，回到第一页重新拉取即可看到
        currentPage = 1;
        loadGoods();
    });
})();
