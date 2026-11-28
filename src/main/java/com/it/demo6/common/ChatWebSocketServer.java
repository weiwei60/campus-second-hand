package com.it.demo6.common; // 根据你的包名修改

import com.it.demo6.common.JwtUtil; // 修改为你自己的 JwtUtil 路径
import io.jsonwebtoken.Claims;
import jakarta.websocket.*;
import jakarta.websocket.server.ServerEndpoint;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
@ServerEndpoint("/ws/chat") // 前端连接的地址
public class ChatWebSocketServer {

    // 1. 静态注入 JwtUtil
    private static JwtUtil jwtUtil;
    @Autowired
    public void setJwtUtil(JwtUtil jwtUtil) {
        ChatWebSocketServer.jwtUtil = jwtUtil;
    }

    // 2. 存储在线用户的连接。Key: userId, Value: WebSocket会话
    //    必须是 static：WebSocket 容器为每条连接 new 一个实例，实例字段存不住全局状态
    private static final Map<Integer, Session> onlineSessions = new ConcurrentHashMap<>();
    // 反向索引：sessionId -> userId，用来在断开时快速找到该删哪一条
    private static final Map<String, Integer> sessionUserId = new ConcurrentHashMap<>();

    // 3. 当客户端连接时触发
    @OnOpen
    public void onOpen(Session session) {
        // 浏览器 WebSocket API 不能自定义请求头，所以 token 只能挂在 URL 上：
        // ws://localhost:8088/ws/chat?token=xxx
        String token = resolveToken(session.getQueryString());
        if (token == null || token.isEmpty()) {
            System.out.println("🔴 未携带 Token，拒绝连接");
            closeQuietly(session);
            return;
        }
        if (jwtUtil == null) {
            // 极端情况下 Spring 容器还没把 JwtUtil 注入进来，避免空指针把连接线程打挂
            System.out.println("🔴 JwtUtil 未注入，拒绝连接");
            closeQuietly(session);
            return;
        }

        Claims claims = jwtUtil.parseToken(token);
        if (claims == null) {
            System.out.println("🔴 Token 无效或已过期，断开连接");
            closeQuietly(session);
            return;
        }

        // JWT 数字 claim 反序列化后可能是 Integer 或 Long，统一按 Number 取，避免 ClassCastException
        Object idValue = claims.get("userId");
        if (!(idValue instanceof Number)) {
            System.out.println("🔴 Token 中没有 userId");
            closeQuietly(session);
            return;
        }
        Integer userId = ((Number) idValue).intValue();

        // 同一个账号只保留最新一条连接（多标签页时后连的顶掉先连的）
        Session old = onlineSessions.put(userId, session);
        if (old != null && old != session) {
            closeQuietly(old);
        }
        sessionUserId.put(session.getId(), userId);
        System.out.println("🟢 用户通过 Token 上线，ID: " + userId + "，当前在线人数: " + onlineSessions.size());
    }

    // 4. 当客户端断开连接时触发
    @OnClose
    public void onClose(Session session) {
        Integer userId = sessionUserId.remove(session.getId());
        if (userId != null) {
            // 两参 remove：只有当前映射还是这条连接时才删，避免误删同账号后来建立的新会话
            onlineSessions.remove(userId, session);
            System.out.println("🔴 用户下线，ID: " + userId + "，当前在线人数: " + onlineSessions.size());
        }
    }

    // 5. 收到客户端消息时触发（通常前端不怎么发，主要是后端推）
    @OnMessage
    public void onMessage(String message, Session session) {
        System.out.println("收到前端消息: " + message);
    }

    @OnError
    public void onError(Session session, Throwable error) {
        error.printStackTrace();
        // 网络异常断开时不一定触发 onClose，这里同步清理，防止 Map 里的死连接越积越多
        Integer userId = sessionUserId.remove(session.getId());
        if (userId != null) {
            onlineSessions.remove(userId, session);
        }
    }

    // 6. 🔥 核心方法：给指定用户推送消息（供 Service 调用）
    public static void sendMessageToUser(Integer targetUserId, String message) {
        Session session = onlineSessions.get(targetUserId);//得到对方的ID
        if (session == null || !session.isOpen()) {
            System.out.println("用户 " + targetUserId + " 不在线，稍后可在进入聊天时拉取历史记录");
            return;
        }
        // 用异步发送：同步 sendText 在上一条还没发完时再次推送会抛 TEXT_FULL_WRITING，
        // 反过来卡住发消息的 HTTP 线程
        session.getAsyncRemote().sendText(message);
    }

    // 从 query 里取 token，兼容 "token=xxx" 和 "a=1&token=xxx" 两种写法
    private static String resolveToken(String query) {
        if (query == null || query.isEmpty()) {
            return null;
        }
        for (String pair : query.split("&")) {
            if (pair.startsWith("token=")) {
                return pair.substring("token=".length());
            }
        }
        return null;
    }

    private static void closeQuietly(Session session) {
        try {
            session.close();
        } catch (IOException ignored) {
        }
    }
}