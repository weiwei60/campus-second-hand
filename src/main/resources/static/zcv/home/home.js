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

    // 项目 application.yml 中 server.port = 8088，和登录、发布接口保持一致。
    // 如果后端端口发生变化，只需要改这一处。
    var API_BASE = 'http://localhost:8088';
    var DEFAULT_AVATAR = 'https://api.dicebear.com/7.x/adventurer/svg?seed=Felix';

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
        var avatarImg = document.getElementById('avatar-img');
        var fileInput = document.getElementById('avatar-file-input');
        if (!avatarImg || !fileInput) return;

        var isUploading = false;

        // 1. 默认加载：优先使用本地保存的头像，没有则使用在线默认头像
        var savedAvatar = localStorage.getItem('userAvatar') || localStorage.getItem('avatar');
        avatarImg.src = savedAvatar ? toAbsoluteUrl(savedAvatar) : DEFAULT_AVATAR;

        // 头像地址失效（文件被删、端口变化等）时回退默认头像，避免一直显示破图
        avatarImg.addEventListener('error', function () {
            if (avatarImg.getAttribute('src') === DEFAULT_AVATAR) return;
            avatarImg.src = DEFAULT_AVATAR;
            localStorage.removeItem('userAvatar');
            localStorage.removeItem('avatar');
        });

        // 2. 点击头像，打开文件选择框
        avatarImg.addEventListener('click', function () {
            if (!isUploading) fileInput.click();
        });

        // 3. 选择文件后校验并上传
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
            if (file.size > 2 * 1024 * 1024) {
                alert('图片太大了，请上传小于 2MB 的图片！');
                fileInput.value = '';
                return;
            }

            uploadAvatar(file);
        });

        // 把后端返回的相对路径补全成可直接访问的完整地址
        function toAbsoluteUrl(path) {
            if (!path) return DEFAULT_AVATAR;
            if (path.indexOf('data:') === 0) return path;
            if (/^https?:\/\//i.test(path)) {
                // 兼容旧版本缓存的完整地址（可能写的是 8080 或其他端口），统一改回当前后端
                var match = path.match(/^(https?:\/\/[^\/]+)(\/.*)$/);
                return match ? API_BASE + match[2] : path;
            }
            return API_BASE + (path.charAt(0) === '/' ? path : '/' + path);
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
                    var fullUrl = toAbsoluteUrl(avatarPath);
                    fullUrl += (fullUrl.indexOf('?') === -1 ? '?' : '&') + 't=' + new Date().getTime();

                    avatarImg.src = fullUrl;

                    // 只保存相对路径：后端端口/域名变化时也能重新拼出正确地址
                    localStorage.setItem('userAvatar', avatarPath);
                    localStorage.removeItem('avatar'); // 清理旧版本使用的 key

                    // 通知主框架同步右上角头像
                    syncTopbarAvatar(fullUrl);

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
        function syncTopbarAvatar(url) {
            try {
                if (window.parent && window.parent !== window) {
                    window.parent.postMessage({ type: 'sc:avatar-updated', url: url }, '*');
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

    /* ---------------- 发布成功后同步数量 ---------------- */
    var onlineEl = document.getElementById('stat-online');
    var menuCountEl = document.getElementById('menu-publish-count');
    var publishCount = 0;

    window.addEventListener('goods:published', function (event) {
        if (!event.detail) return;
        publishCount += 1;
        onlineEl.textContent = String(publishCount);
        menuCountEl.textContent = String(publishCount);
    });

    /* ---------------- 菜单点击（演示） ---------------- */
    document.querySelectorAll('.menu-item').forEach(function (item) {
        item.setAttribute('tabindex', '0');
        item.setAttribute('role', 'button');

        function openMenu() {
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

        if (window.SCPublish) {
            window.SCPublish.toast('已安全退出');
        }

        window.setTimeout(function () {
            redirect(loginUrl);
        }, 600);
    });
})();
