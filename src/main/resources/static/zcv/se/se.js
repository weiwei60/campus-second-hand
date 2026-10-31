/**
 * 发现页交互
 *
 * 说明：
 * 1. 目前后端还没有“商品列表”接口，所以页面上的 6 个卡片是静态占位。
 *    接入列表接口后，把占位卡片替换成接口数据即可。
 * 2. 发布商品逻辑不写在这里，由 ../common/publish.js 统一提供：
 *    - 本页在 iframe 中时，点击发布按钮会自动调用主框架的弹窗；
 *    - 发布成功后，共享脚本会派发 goods:published 事件，
 *      下面的监听器负责把新商品插到列表最前面。
 */
(function () {
    'use strict';

    var grid = document.getElementById('goods-grid');
    var empty = document.getElementById('empty-result');
    var searchForm = document.getElementById('search-form');
    var searchInput = document.getElementById('search-input');

    /* ---------------- 搜索过滤 ---------------- */
    function filterGoods(keyword) {
        var kw = keyword.trim().toLowerCase();
        var cards = grid.querySelectorAll('.goods-card');
        var visibleCount = 0;

        Array.prototype.forEach.call(cards, function (card) {
            var title = card.dataset.title || '';
            var matched = !kw || title.toLowerCase().indexOf(kw) !== -1;
            card.hidden = !matched;
            if (matched) visibleCount += 1;
        });

        empty.hidden = visibleCount !== 0;
    }

    searchForm.addEventListener('submit', function (event) {
        event.preventDefault();
        filterGoods(searchInput.value);
    });

    // 输入即筛选；点击搜索框自带的清除按钮时也会触发 input
    searchInput.addEventListener('input', function () {
        filterGoods(searchInput.value);
    });

    /* ---------------- 发布成功后插入新商品 ---------------- */
    function formatPrice(value) {
        var num = Number(value);
        if (!isFinite(num)) return '--';
        return num % 1 === 0 ? String(num) : num.toFixed(2);
    }

    function buildGoodsCard(goods) {
        var card = document.createElement('a');
        card.className = 'goods-card is-new';
        card.href = '../goods/detail.html';
        card.target = '_top';
        card.dataset.title = goods.name;

        var thumb = document.createElement('div');
        thumb.className = 'goods-thumb';
        thumb.innerHTML =
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
                '<rect x="3" y="3" width="18" height="18" rx="3"></rect>' +
                '<circle cx="8.5" cy="8.5" r="1.5"></circle>' +
                '<path d="m21 15-5-5L5 21"></path>' +
            '</svg>' +
            '<span>图片占位</span>';

        var body = document.createElement('div');
        body.className = 'goods-body';

        var title = document.createElement('h2');
        title.className = 'goods-title';
        title.textContent = goods.name;

        var foot = document.createElement('div');
        foot.className = 'goods-foot';

        var price = document.createElement('span');
        price.className = 'goods-price';
        var currency = document.createElement('em');
        currency.textContent = '¥';
        price.appendChild(currency);
        price.appendChild(document.createTextNode(' ' + formatPrice(goods.price)));

        var time = document.createElement('span');
        time.className = 'goods-time';
        time.textContent = '刚刚';

        foot.appendChild(price);
        foot.appendChild(time);
        body.appendChild(title);
        body.appendChild(foot);
        card.appendChild(thumb);
        card.appendChild(body);

        return card;
    }

    // 主框架（或本页）发布成功后会派发这个事件
    window.addEventListener('goods:published', function (event) {
        var goods = event.detail;
        if (!goods || !goods.name) return;

        grid.prepend(buildGoodsCard(goods));
        filterGoods(searchInput.value); // 保持当前搜索条件
    });
})();
