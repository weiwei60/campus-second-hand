/**
 * ============================================================
 * 发布商品逻辑（全站共用，纯原生 JS）
 * ============================================================
 * 使用方式：
 *   1. 页面引入 common/publish.css 和 common/publish.js；
 *   2. 给任意“发布”按钮加 data-open-publish 属性：
 *        <button type="button" data-open-publish>＋ 发布闲置</button>
 *   3. 点击后自动打开同一套弹窗，并提交到后端 /goods/insertGoods（支持多图）。
 *
 * 在 main.html 的 iframe 架构下如何共享：
 *   - main.html 引入了本文件，由主框架负责“渲染弹窗”；
 *   - se.html / home.html 也引入本文件，但当它们检测到自己处在 iframe 中时，
 *     会自动调用 window.parent.SCPublish.open()，因此三个页面看到的是
 *     同一个弹窗，而不是每个页面各写一遍发布逻辑；
 *   - 发布成功后，主框架向所有 iframe 广播 goods:published 事件，
 *     发现页监听这个事件即可插入新商品，无需重复写发布代码。
 *
 * 如果单独打开 se.html / home.html（不在 iframe 中），本文件会自动
 * 在当前页面创建弹窗，保证脱离主框架也能正常发布。
 * ============================================================
 */
(function () {
    'use strict';

    var API_URL = 'http://localhost:8088/goods/insertGoods';
    var OVERLAY_ID = 'sc-publish-overlay';

    // 图片上传限制：与后端 multipart 配置保持一致（只收图片、单张不超过 10MB）
    var MAX_IMAGE_COUNT = 9;
    var MAX_IMAGE_SIZE = 10 * 1024 * 1024;
    // 待上传的图片文件，发布成功后清空
    var pendingFiles = [];

    var overlay = null;
    var toastEl = null;
    var toastTimer = null;

    /* ---------------- 轻提示 ---------------- */
    function toast(message) {
        if (!toastEl) {
            toastEl = document.createElement('div');
            toastEl.className = 'sc-toast';
            document.body.appendChild(toastEl);
        }
        toastEl.textContent = message;
        toastEl.classList.add('is-show');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function () {
            toastEl.classList.remove('is-show');
        }, 2200);
    }

    /* ---------------- 构建弹窗 ---------------- */
    function buildModal() {
        var wrap = document.createElement('div');
        wrap.className = 'sc-publish-overlay';
        wrap.id = OVERLAY_ID;
        wrap.innerHTML =
            '<section class="sc-publish-modal" role="dialog" aria-modal="true" aria-labelledby="sc-publish-title">' +
                '<header class="sc-publish-head">' +
                    '<div>' +
                        '<h3 id="sc-publish-title">发布闲置</h3>' +
                        '<p>让好东西找到新主人</p>' +
                    '</div>' +
                    '<button type="button" class="sc-publish-close" data-close aria-label="关闭弹窗">' +
                        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
                            '<path d="M18 6 6 18M6 6l12 12"></path>' +
                        '</svg>' +
                    '</button>' +
                '</header>' +
                '<form class="sc-publish-form" novalidate>' +
                    '<label class="sc-field">' +
                        '<span>商品名称</span>' +
                        '<input name="goodsName" type="text" maxlength="30" placeholder="例如：九成新蓝牙耳机">' +
                    '</label>' +
                    '<div class="sc-field-row">' +
                        '<label class="sc-field">' +
                            '<span>价格（元）</span>' +
                            '<input name="goodsPrice" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00">' +
                        '</label>' +
                        '<label class="sc-field">' +
                            '<span>库存</span>' +
                            '<input name="goodsStock" type="number" min="1" step="1" inputmode="numeric" value="1">' +
                        '</label>' +
                    '</div>' +
                    '<label class="sc-field">' +
                        '<span>商品描述</span>' +
                        '<textarea name="goodsDesc" rows="3" maxlength="200" placeholder="成色、入手渠道、使用感受..."></textarea>' +
                    '</label>' +
                    '<div class="sc-field">' +
                        '<span>商品图片（最多 ' + MAX_IMAGE_COUNT + ' 张，第一张作为封面）</span>' +
                        '<div class="sc-upload" id="sc-upload">' +
                            '<label class="sc-upload-add" for="sc-image-input">' +
                                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
                                    '<path d="M12 5v14M5 12h14"></path>' +
                                '</svg>' +
                                '<span>添加图片</span>' +
                            '</label>' +
                            '<input class="sc-upload-input" id="sc-image-input" type="file" accept="image/*" multiple>' +
                        '</div>' +
                    '</div>' +
                    '<div class="sc-publish-actions">' +
                        '<button type="button" class="sc-btn ghost" data-close>取消</button>' +
                        '<button type="submit" class="sc-btn primary">确认发布</button>' +
                    '</div>' +
                '</form>' +
            '</section>';

        document.body.appendChild(wrap);
        wireModal(wrap);
        return wrap;
    }

    function ensureModal() {
        if (!overlay) {
            overlay = document.getElementById(OVERLAY_ID) || buildModal();
        }
        return overlay;
    }

    /* ---------------- 打开 / 关闭 ---------------- */
    function open() {
        var el = ensureModal();
        el.classList.add('is-open');
        document.body.classList.add('sc-modal-open');
        window.setTimeout(function () {
            var input = el.querySelector('input[name="goodsName"]');
            if (input) input.focus();
        }, 80);
    }

    function close() {
        if (!overlay) return;
        overlay.classList.remove('is-open');
        document.body.classList.remove('sc-modal-open');
    }

    /**
     * 当前页面内的发布按钮被点击时的入口：
     * 在 iframe 中则转交给主框架打开弹窗，否则在本页打开。
     */
    function openFromCurrentPage() {
        try {
            if (window.parent && window.parent !== window && window.parent.SCPublish) {
                window.parent.SCPublish.open();
                return;
            }
        } catch (e) {
            /* 跨域等异常时退回本页弹窗 */
        }
        open();
    }

    /* ---------------- 发布成功后的广播 ---------------- */
    function notifyPublished(goods) {
        // 先通知当前页面，方便同页面的商品列表立即更新
        window.dispatchEvent(new CustomEvent('goods:published', { detail: goods }));

        var message = { type: 'sc:goods-published', goods: goods };

        // 子页面发布成功：告诉主框架，由主框架统一广播给所有 iframe
        if (window.parent && window.parent !== window) {
            try {
                window.parent.postMessage(message, '*');
            } catch (e) { /* 忽略 */ }
            return;
        }

        // 主框架发布成功：广播给所有子页面
        var frames = document.querySelectorAll('iframe');
        for (var i = 0; i < frames.length; i++) {
            try {
                frames[i].contentWindow.postMessage(message, '*');
            } catch (e) { /* 忽略 */ }
        }
    }

    // 子页面接收主框架的广播，并转成页面内可直接监听的事件
    window.addEventListener('message', function (event) {
        var data = event.data;
        if (!data || data.type !== 'sc:goods-published') return;
        window.dispatchEvent(new CustomEvent('goods:published', { detail: data.goods || null }));
    });

    /* ---------------- 表单提交 ---------------- */
    function wireModal(el) {
        // 点击遮罩空白处或取消按钮关闭
        el.addEventListener('click', function (event) {
            if (event.target === el) {
                close();
                return;
            }
            if (event.target.closest && event.target.closest('[data-close]')) {
                close();
            }
        });

        var form = el.querySelector('.sc-publish-form');
        var submitBtn = form.querySelector('.sc-btn.primary');

        /* ---------------- 商品图片选择 ---------------- */
        var uploadEl = el.querySelector('#sc-upload');
        var fileInput = el.querySelector('#sc-image-input');
        var addBtn = el.querySelector('.sc-upload-add');

        // 把已选图片渲染成一排缩略图（带删除按钮）
        function renderPreviews() {
            // 先清掉旧缩略图，再按 pendingFiles 重新生成
            var oldItems = uploadEl.querySelectorAll('.sc-upload-item');
            for (var i = 0; i < oldItems.length; i++) {
                oldItems[i].remove();
            }

            pendingFiles.forEach(function (file, index) {
                var item = document.createElement('div');
                item.className = 'sc-upload-item';

                var img = document.createElement('img');
                img.alt = file.name;
                img.src = URL.createObjectURL(file);
                // 本地预览加载后就释放内存
                img.addEventListener('load', function () {
                    URL.revokeObjectURL(img.src);
                });

                var removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.className = 'sc-upload-remove';
                removeBtn.title = '移除这张图片';
                removeBtn.textContent = '×';
                removeBtn.addEventListener('click', function () {
                    pendingFiles.splice(index, 1);
                    renderPreviews();
                });

                item.appendChild(img);
                item.appendChild(removeBtn);
                uploadEl.insertBefore(item, addBtn);
            });

            // 达到上限就隐藏“添加图片”按钮
            addBtn.hidden = pendingFiles.length >= MAX_IMAGE_COUNT;
        }

        // 清空已选图片（发布成功后调用）
        function resetImages() {
            pendingFiles = [];
            renderPreviews();
        }

        fileInput.addEventListener('change', function () {
            var files = Array.prototype.slice.call(fileInput.files || []);
            for (var i = 0; i < files.length; i++) {
                var file = files[i];

                if (pendingFiles.length >= MAX_IMAGE_COUNT) {
                    toast('最多上传 ' + MAX_IMAGE_COUNT + ' 张图片');
                    break;
                }
                // 只接收图片类型
                if (!file.type || file.type.indexOf('image/') !== 0) {
                    toast('「' + file.name + '」不是图片文件');
                    continue;
                }
                // 与后端 multipart 单文件上限保持一致（10MB）
                if (file.size > MAX_IMAGE_SIZE) {
                    toast('「' + file.name + '」超过 10MB，请压缩后再传');
                    continue;
                }
                pendingFiles.push(file);
            }
            // 清空 input，方便重复选择同一张图片
            fileInput.value = '';
            renderPreviews();
        });

        renderPreviews();

        form.addEventListener('submit', function (event) {
            event.preventDefault();

            var nameInput = form.querySelector('[name="goodsName"]');
            var priceInput = form.querySelector('[name="goodsPrice"]');
            var stockInput = form.querySelector('[name="goodsStock"]');
            var descInput = form.querySelector('[name="goodsDesc"]');

            var name = nameInput.value.trim();
            var priceText = priceInput.value.trim();
            var stockText = stockInput.value.trim();
            var description = descInput.value.trim();

            // 前端校验，避免无意义的请求
            if (!name) {
                toast('请填写商品名称');
                nameInput.focus();
                return;
            }
            if (priceText === '' || isNaN(Number(priceText)) || Number(priceText) < 0) {
                toast('请填写正确的价格');
                priceInput.focus();
                return;
            }

            var stock = Number(stockText);
            if (!isFinite(stock) || stock < 1 || Math.floor(stock) !== stock) {
                toast('库存至少为 1 件');
                stockInput.focus();
                return;
            }

            var token = localStorage.getItem('token');
            if (!token) {
                toast('请先登录后再发布闲置');
                return;
            }

            // 后端使用 Goods 实体接收表单，字段名保持一致
            var formData = new FormData();
            formData.append('name', name);
            formData.append('price', priceText);
            formData.append('stock', String(stock));
            formData.append('description', description);

            // 多图上传：后端参数名 files（MultipartFile[]）
            pendingFiles.forEach(function (file) {
                formData.append('files', file);
            });

            var originalText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = '发布中...';

            fetch(API_URL, {
                method: 'POST',
                headers: {
                    // FormData 的 Content-Type 由浏览器自动生成，不要手写
                    'Authorization': token
                },
                body: formData
            })
                .then(function (response) {
                    return response.json()
                        .catch(function () { return {}; })
                        .then(function (data) {
                            return { status: response.status, data: data };
                        });
                })
                .then(function (result) {
                    if (result.status === 401) {
                        throw new Error(result.data.msg || '登录已过期，请重新登录');
                    }

                    var data = result.data || {};
                    if (data.code === 200) {
                        toast(data.msg || '发布成功！');
                        var goods = {
                            name: name,
                            price: Number(priceText),
                            stock: stock,
                            description: description
                        };
                        close();
                        form.reset();
                        resetImages();
                        notifyPublished(goods);
                    } else {
                        toast(data.msg || '发布失败，请稍后再试');
                    }
                })
                .catch(function (error) {
                    toast(error && error.message ? error.message : '网络异常，请稍后再试');
                })
                .finally(function () {
                    submitBtn.disabled = false;
                    submitBtn.textContent = originalText;
                });
        });

        // ESC 关闭
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && overlay && overlay.classList.contains('is-open')) {
                close();
            }
        });
    }

    // 事件委托：任何带 data-open-publish 的按钮都能触发发布弹窗
    document.addEventListener('click', function (event) {
        var trigger = event.target.closest ? event.target.closest('[data-open-publish]') : null;
        if (!trigger) return;
        event.preventDefault();
        openFromCurrentPage();
    });

    // 暴露给主框架 / 子页面调用
    window.SCPublish = {
        open: openFromCurrentPage,
        close: close,
        toast: toast
    };
})();
