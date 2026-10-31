package com.it.demo6.controller;

import com.it.demo6.common.JwtInterceptor;
import com.it.demo6.common.Result;
import com.it.demo6.entity.Goods;
import com.it.demo6.entity.User;
import com.it.demo6.service.UserService;
import lombok.Getter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import javax.xml.crypto.Data;
import java.text.DateFormat;
import java.util.HashMap;
import java.util.Map;

@RestController
@CrossOrigin
@RequestMapping("/user")

public class UserController {

   @Autowired UserService userService;
   @Autowired JwtInterceptor jwtInterceptor;





    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping("/register")
    public Result<?> register(User user) {
        return userService.register(user);
    }
    @PostMapping("/login")
    public Result<?> login(User user){
        return userService.login(user);
    }

    @PostMapping("/insertGoods")
    public Result<?> insertGoods( Goods goods,@RequestAttribute("currentUserId")Integer userId){


            return userService.insertGoods(goods,userId);

    }
    /**
     * 上传头像接口
     * 注意：因为是表单文件上传，参数不用加 @RequestBody
     */
    @PostMapping("/avatar")
    public Result<?> uploadAvatar(
            @RequestParam("file") MultipartFile file,
            @RequestAttribute("currentUserId") Integer currentUserId // 从拦截器获取当前用户身份
    ) {
        try {
            // 调用 Service 处理文件并更新数据库
            String newAvatarUrl = userService.updateAvatar(file, currentUserId);


            // 返回成功，把最新的头像路径给前端（前端用来更新 img 的 src）
            return Result.success(newAvatarUrl);
        } catch (RuntimeException e) {
            return Result.error(e.getMessage());
        }
    }





//    @PostMapping("/list")
//    public Result<?> list(User user){
//        Map<String,Object> data = new HashMap<>();
//        data.put("name",user.getName());
//        return Result.suc(data);
//    }

    //    private static ResponseEntity<Map<String, Object>> fail(HttpStatus status, String message) {
//        Map<String, Object> m = new HashMap<>(4);
//        m.put("success", false);
//        m.put("message", message);
//        return ResponseEntity.status(status).body(m);
//    }
}
