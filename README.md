# 🎒 校园二手交易平台 (Campus Second-Hand Market)

![Java](https://img.shields.io/badge/Java-17/24-orange.svg)
![Spring Boot](https://img.shields.io/badge/SpringBoot-3.x-green.svg)
![Redis](https://img.shields.io/badge/Redis-7.0-red.svg)
![MySQL](https://img.shields.io/badge/MySQL-8.0-blue.svg)

> 一个基于前后端分离架构、面向校园场景的二手物品流转平台。包含完整的用户鉴权、多图商品发布、实时聊天及订单交易闭环。

## 🔗 在线体验 / 演示
*(由于未部署云服务器，请参考下方“本地运行指南”启动)*
*   **前台用户端**：`http://localhost:8088/zcv/main.html`
*   **后台管理端**：`http://localhost:8088/zcv/index/index.html` *(开发中)*
*   **测试账号**：用户:`xiaobai` / 密码: `12345678` / 手机号:`14325678990(自行注册亦可)`
管理员:`admin` / 密码: `12345678` / 手机号: `13345678900`
* 统一登录在"" zcv/login/login.html" 下
* 在根目录下分别建 goodsUpload 和 upload  存放商品图片和用户头像
## 🛠️ 技术栈
- **后端**：Spring Boot 3, MyBatis, MySQL, Redis, Redisson, WebSocket, JWT
- **前端**：原生 HTML / CSS / JavaScript (Fetch API)
- **工具与环境**：Maven, Docker, Git

### 1. 环境准备
- JDK 17 或更高版本
- MySQL 8.0+
- Redis 7.0+ (推荐使用 Docker 启动：`docker run -d -p 6379:6379 redis`)

### 2. 数据库初始化
1. 在本地 MySQL 中新建数据库 `ww`。
2. 找到项目根目录下的 `sq.sql` 文件，在数据库中执行该脚本以导入表结构和初始数据。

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