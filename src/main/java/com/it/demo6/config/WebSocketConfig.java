package com.it.demo6.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.server.standard.ServerEndpointExporter;

// 必须加 @Configuration：只有被 Spring 扫描到，下面的 @Bean 才会生效。
// ServerEndpointExporter 的作用是把 @ServerEndpoint 注解的类注册到内嵌 Tomcat 的 WebSocket 容器，
// 少了它，前端连接 /ws/chat 会直接 404（握手就被拒）
@Configuration
public class WebSocketConfig {
    @Bean
    public ServerEndpointExporter serverEndpointExporter(){
        return new ServerEndpointExporter();
    }
}
