package com.it.demo6.controller;

import com.it.demo6.common.Result;
import com.it.demo6.entity.User;
import com.it.demo6.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@CrossOrigin
@RequestMapping("/admin")
public class AdminController {
    @Autowired
    UserService userService;
    @GetMapping("/list")
    public Result<?> list(User user){
        return userService.userList(user);

    }
}
