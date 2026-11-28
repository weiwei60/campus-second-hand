/**
 * ============================================================
 * 头像地址统一处理（全站共用，纯原生 JS）
 * ============================================================
 * 解决的问题：
 *   1. 历史老用户的 avatar 可能为 null，统一兜底成默认头像 /upload/img.png；
 *   2. 数据库只存相对路径（/upload/xxx.jpg），需要拼接后端域名；
 *   3. 旧版本 localStorage 里可能存了带其它端口的完整地址，需要统一改写；
 *   4. 换头像后需要时间戳防缓存。
 *
 * 使用方式：
 *   getFullAvatarUrl(avatar)             -> 完整地址，null 时返回默认头像
 *   getFullAvatarUrl(avatar, true)       -> 完整地址 + 时间戳（防缓存）
 *   window.SCAvatar.DEFAULT_URL          -> 默认头像完整地址
 * ============================================================
 */
(function (global) {
    'use strict';

    // 与 application.yml 的 server.port = 8088 保持一致，端口变化只需要改这一处
    var API_BASE = 'http://localhost:8088';
    var DEFAULT_AVATAR_PATH = '/upload/img.png';

    /**
     * 把 avatar 转成可直接放进 <img src> 的完整地址
     * @param {string|null|undefined} avatar 后端返回的头像路径（可能是 null）
     * @param {boolean} [withTimestamp] 是否追加时间戳防缓存
     * @returns {string}
     */
    function getFullAvatarUrl(avatar, withTimestamp) {
        // 规则 2：avatar 为 null / 空串时，直接兜底默认头像（兼容历史老用户）
        var path = avatar || DEFAULT_AVATAR_PATH;
        var url;

        if (/^data:/i.test(path)) {
            // 注册页 FileReader 生成的本地预览地址
            url = path;
        } else if (/^https?:\/\//i.test(path)) {
            // 兼容旧版本缓存的完整地址（可能写的是 8080 或其他端口），统一改回当前后端
            var match = path.match(/^(https?:\/\/[^\/]+)(\/[^?]*)/);
            url = match ? API_BASE + match[2] : path;
        } else {
            url = API_BASE + (path.charAt(0) === '/' ? path : '/' + path);
        }

        if (withTimestamp) {
            url += (url.indexOf('?') === -1 ? '?' : '&') + 't=' + new Date().getTime();
        }
        return url;
    }

    // 同时暴露命名空间和全局函数，任意页面都能直接调用
    global.SCAvatar = {
        API_BASE: API_BASE,
        DEFAULT_PATH: DEFAULT_AVATAR_PATH,
        DEFAULT_URL: API_BASE + DEFAULT_AVATAR_PATH,
        getFullAvatarUrl: getFullAvatarUrl
    };
    global.getFullAvatarUrl = getFullAvatarUrl;
})(window);
