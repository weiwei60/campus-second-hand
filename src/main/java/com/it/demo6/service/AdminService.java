package com.it.demo6.service;

import com.it.demo6.common.Result;
import org.springframework.stereotype.Service;

@Service
public interface AdminService {
    Result<?> userList();
    //管理员修改指定用户的状态（1 启用 / 0 禁用）
    Result<?> updateStatus(Integer currentUserId, String role, Integer targetUserId, Integer status);
}
