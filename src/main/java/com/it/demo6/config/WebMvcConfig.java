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
    @Value("${file.goods-upload-dir}")
    private String goodsUploadDir;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(jwtInterceptor)
                // 只拦截业务接口：静态页面（/zcv/**）和上传的图片（/upload/**、/goodsUpload/**）必须放行，
                // 否则浏览器直接打开页面或 <img> 加载头像都会返回 401
                .addPathPatterns("/**")//如果用/** 就需要去把静态资源排除
                // 登录、注册不需要 Token
                .excludePathPatterns("/user/login", "/user/register","/test")
                // 静态资源与上传的图片不需要 Token，<img> 请求不会带 Authorization；
                // /zcv/** 是纯前端页面（html/css/js），浏览器直接打开时也带不上 Token
                .excludePathPatterns("/static/**", "/zcv/**", "/upload/**", "/goodsUpload/**","/test.html","/ws/**", "/error")
                // 发现页列表、搜索与商品详情允许未登录浏览（我的发布 /goods/myList 仍需 Token）
                .excludePathPatterns("/goods/list", "/goods/detail", "/goods/search");
    }
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry){
        // 头像图片：/upload/** -> file.upload-dir
        registry.addResourceHandler("/upload/**")
                .addResourceLocations(toResourceLocation(uploadDir));
        // 商品图片：/goodsUpload/** -> file.goods-upload-dir
        // 少了这条映射，商品卡片和详情页的图片会 404
        registry.addResourceHandler("/goodsUpload/**")
                .addResourceLocations(toResourceLocation(goodsUploadDir));
    }

    /**
     * 把本地目录转成标准的 file:///D:/.../ 地址，并在目录不存在时自动创建，
     * 避免 Windows 盘符路径解析异常、也避免资源映射命中不到
     */
    private String toResourceLocation(String dirPath) {
        Path dir = Paths.get(dirPath).toAbsolutePath().normalize();
        try {
            Files.createDirectories(dir);
        } catch (IOException ignored) {
        }
        return dir.toUri().toString();
    }
}