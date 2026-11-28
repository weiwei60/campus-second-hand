/**
 * ============================================================
 * 图片地址统一处理（全站共用，纯原生 JS）
 * ============================================================
 * 解决的问题：
 *   1. 数据库只存相对路径（/goodsUpload/xxx.png、/upload/img.png），需要拼上后端域名；
 *   2. 老数据可能是完整 http 地址，甚至端口不对，统一改写回当前后端地址；
 *   3. 商品没有图片时统一兜底默认图 /upload/img.png。
 *
 * 使用方式：
 *   resolveImageUrl(path)        -> 完整图片地址，空值时返回默认图
 *   window.SCImage.API_BASE      -> 后端域名 http://localhost:8088
 * ============================================================
 */
(function (global) {
    'use strict';

    // 与 application.yml 的 server.port = 8088 保持一致，端口变化只需要改这一处
    var API_BASE = 'http://localhost:8088';
    var DEFAULT_IMAGE_PATH = '/upload/img.png';

    /**
     * 把数据库里的图片路径转成可直接放进 <img src> 的完整地址
     * @param {string|null|undefined} path 后端返回的图片路径（可能是 null）
     * @returns {string}
     */
    function resolveImageUrl(path) {
        // 没图就用默认图，保证卡片、轮播图不会出现空白
        var p = path || DEFAULT_IMAGE_PATH;

        if (/^data:/i.test(p)) {
            // 本地 FileReader 预览地址
            return p;
        }
        if (/^https?:\/\//i.test(p)) {
            // 兼容旧数据里的完整地址，统一改回当前后端
            var match = p.match(/^(https?:\/\/[^\/]+)(\/[^?]*)/);
            return match ? API_BASE + match[2] : p;
        }
        return API_BASE + (p.charAt(0) === '/' ? p : '/' + p);
    }

    global.SCImage = {
        API_BASE: API_BASE,
        DEFAULT_PATH: DEFAULT_IMAGE_PATH,
        DEFAULT_URL: API_BASE + DEFAULT_IMAGE_PATH,
        resolve: resolveImageUrl
    };
    global.resolveImageUrl = resolveImageUrl;
})(window);
