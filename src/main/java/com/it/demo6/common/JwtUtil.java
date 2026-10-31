package com.it.demo6.common;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Component;

import java.security.Key;
import java.util.Date;

@Component
public class JwtUtil {

    // 签名密钥（绝对不能泄露，真实项目里写在配置文件中，且长度要够）
    private static final String SECRET = "ThisIsMyVerySecretKeyForJwtToken1234567890";
    private static final Key KEY = Keys.hmacShaKeyFor(SECRET.getBytes());

    // 过期时间：24小时
    private static final long EXPIRATION_TIME = 24 * 60 * 60 * 1000;

    // 1. 生成 Token
    public String generateToken(Integer userId, String name,String role) {
        return Jwts.builder()
                .claim("userId", userId) // 存入自定义数据
                .claim("name", name)
                .claim("role",role)
                .setIssuedAt(new Date()) // 签发时间
                .setExpiration(new Date(System.currentTimeMillis() + EXPIRATION_TIME)) // 过期时间
                .signWith(KEY, SignatureAlgorithm.HS256) // 签名算法
                .compact();
    }

    // 2. 解析 Token（验证是否伪造、是否过期）
    public Claims parseToken(String token) {
        try {
            return Jwts.parserBuilder()
                    .setSigningKey(KEY)
                    .build()
                    .parseClaimsJws(token)
                    .getBody();
        } catch (Exception e) {
            // Token 过期、被篡改都会在这里抛出异常
            return null;
        }
    }
}