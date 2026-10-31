package com.it.demo6.config;

import com.it.demo6.common.JwtInterceptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {
    @Autowired
    private JwtInterceptor jwtInterceptor;
    @Value("${file.upload-dir}")
    private String uploadDir;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(jwtInterceptor)
                // 只拦截业务接口：静态页面（/zcv/**）和上传的图片（/upload/**）必须放行，
                // 否则浏览器直接打开页面或 <img> 加载头像都会返回 401
                .addPathPatterns("/user/**", "/admin/**")
                // 登录、注册不需要 Token
                .excludePathPatterns("/user/login", "/user/register");
    }
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry){
        // 转成标准的 file:///D:/.../ 地址，避免 Windows 盘符路径解析异常
        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            // 上传目录不存在时自动创建，保证资源映射一定能命中
            Files.createDirectories(dir);
        } catch (IOException ignored) {
        }
        registry.addResourceHandler("/upload/**").addResourceLocations(dir.toUri().toString());
    }
}