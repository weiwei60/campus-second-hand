package com.it.demo6.controller;

import com.it.demo6.common.Result;
import com.it.demo6.entity.User;
import com.it.demo6.service.AdminService;
import com.it.demo6.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

@RestController
@CrossOrigin
@RequestMapping("/admin")
public class AdminController {
    @Autowired
    AdminService adminService;
    @GetMapping("/list")
    public Result<?> list(){
        return adminService.userList();
    }
    //管理员修改用户状态：status 1 启用 / 0 禁用
    @PutMapping("/status/{userId}")
    public Result<?> updateStatus(@RequestAttribute("currentUserId") Integer userId,@RequestAttribute("currentRole") String currentRole,@PathVariable("userId") Integer targetUserId,@RequestParam("status") Integer status){
        return adminService.updateStatus(userId,currentRole,targetUserId,status);
    }
}
