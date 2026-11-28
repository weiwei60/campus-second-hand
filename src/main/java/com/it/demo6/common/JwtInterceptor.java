package com.it.demo6.common;
import com.it.demo6.common.JwtUtil;
import io.jsonwebtoken.Claims;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;



@Component
public class JwtInterceptor implements HandlerInterceptor {

    @Autowired
    private JwtUtil jwtUtil;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {

        // 1. 如果是 OPTIONS 预检请求，直接放行
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) return true;

        // 获取当前请求的 URL 路径
        String requestURI = request.getRequestURI();

        // 1.1 头像等上传后的静态图片必须放行：<img> 标签发起的请求无法携带 Authorization，
        //     否则图片会返回 401，前端看起来就是“上传成功但头像不显示”
        //     /goodsUpload/ 是商品图片目录，同样必须放行
        if (requestURI.startsWith("/upload/") || requestURI.startsWith("/goodsUpload/")) return true;

        // 2. 拿 Token
        String token = request.getHeader("Authorization");
        if (token == null || token.isEmpty()) {
            return setErrorResponse(response, 401, "未登录，请先登录");
        }

        // 3. 解析 Token
        Claims claims;
        try {
            claims = jwtUtil.parseToken(token);
        } catch (Exception e) {
            return setErrorResponse(response, 401, "登录已过期，请重新登录");
        }
        if(claims==null){
            return setErrorResponse(response,401,"无效的token");
        }

        // 4. 获取当前用户的角色
        String role = (String) claims.get("role");
        Integer userId = (Integer) claims.get("userId");

        // 把身份存进 request，方便后面 Controller 用
         request.setAttribute("currentUserId", userId);
        request.setAttribute("currentRole", role);

        // 5. 🚨 权限审判（核心逻辑）
        // 假设我们规定：/user/list 只有 admin 能访问
        if (requestURI.startsWith("/admin/list")) {
            if (!"admin".equals(role)) {
                // 如果当前角色不是 admin，直接拦截并返回 403 无权限
                return setErrorResponse(response, 403, "权限不足，只有管理员才能查看用户列表");
            }
        }

        // 如果校验通过，放行！
        return true;
    }

    // 抽取一个封装报错信息的方法，避免代码重复
    private boolean setErrorResponse(HttpServletResponse response, int status, String msg) throws Exception {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"code\": " + status + ", \"msg\": \"" + msg + "\"}");
        return false;
    }
}