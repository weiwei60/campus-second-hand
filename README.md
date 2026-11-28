# 🎒 校园二手交易平台 (Campus Second-Hand Market)

![Java](https://img.shields.io/badge/Java-17/24-orange.svg)
![Spring Boot](https://img.shields.io/badge/SpringBoot-3.x-green.svg)
![Redis](https://img.shields.io/badge/Redis-7.0-red.svg)
![MySQL](https://img.shields.io/badge/MySQL-8.0-blue.svg)

> 一个基于前后端分离架构、面向校园场景的二手物品流转平台。包含完整的用户鉴权、多图商品发布、实时聊天及订单交易闭环。

## 🔗 在线体验 / 演示
*(由于未部署云服务器，请参考下方“本地运行指南”启动)*
*   **前台用户端**：`http://localhost:8088/zcv/main.html`
*   **后台管理端**：`http://localhost:8088/zcv/admin/index.html` *(开发中)*
*   **测试账号**：买家 `buyer` / 密码 `123456` (自行注册亦可)

## 🛠️ 技术栈
- **后端**：Spring Boot 3, MyBatis, MySQL, Redis, Redisson, WebSocket, JWT
- **前端**：原生 HTML / CSS / JavaScript (Fetch API)
- **工具与环境**：Maven, Docker, Git

## ✨ 核心功能与技术亮点

### 1. 安全与鉴权体系 (JWT + 拦截器)
- 基于 JWT 实现无状态登录认证，手写 `HandlerInterceptor` 拦截器拦截非法请求。
- 在拦截器中统一解析 Token 提取 `userId` 注入 Request，并强制覆盖前端传来的敏感参数，彻底防范水平/垂直越权漏洞。
- 全局放行静态资源（`/upload/**`、`/zcv/**`）与跨域预检请求（`OPTIONS`）。

### 2. 高并发与缓存优化 (Redis + Redisson)
- **缓存击穿防护**：针对首页高频查询的商品列表，引入 Redis 缓存，并利用 **Redisson 分布式锁 + 双重检查机制（Double Check）**，防止缓存失效瞬间大量请求打穿 MySQL。
- **超卖防护**：在下单扣减库存环节，采用 MySQL 乐观锁机制（`UPDATE ... WHERE stock > 0`）防止高并发下的超卖问题。
- **延时任务**：利用 Redis 的过期事件监听，实现订单超时未支付自动取消并回滚库存。

### 3. 文件流与静态资源映射 (MultipartFile)
- 实现商品多图上传与用户头像上传功能。
- 使用 `UUID` 重命名文件防止覆盖，并按业务分类存入本地不同目录。
- 自定义 `WebMvcConfig` 实现物理磁盘路径到虚拟 URL（`/goods_upload/**`）的安全映射，防止本地图片 404。

### 4. 实时通讯 (WebSocket)
- 基于 WebSocket 建立长连接，实现买卖双方的实时聊天。
- 在握手阶段通过 URL 参数传递 Token 并校验，确保通信安全。
- 加入心跳保活机制，并支持离线消息查询。

## 🚀 本地运行指南

### 1. 环境准备
- JDK 17 或更高版本
- MySQL 8.0+
- Redis 7.0+ (推荐使用 Docker 启动：`docker run -d -p 6379:6379 redis`)

### 2. 数据库初始化
1. 在本地 MySQL 中新建数据库 `demo6`。
2. 找到项目根目录下的 `sql/demo6.sql` 文件，在数据库中执行该脚本以导入表结构和初始数据。

### 3. 修改配置
打开 `src/main/resources/application.yml`，修改为你自己的本地配置：
```yaml
spring:
  datasource:
    username: root
    password: 你的数据库密码 # 修改这里
  data:
    redis:
      host: localhost
      port: 6379