package com.it.demo6.controller;

import com.it.demo6.common.JwtInterceptor;
import com.it.demo6.common.Result;
import com.it.demo6.entity.*;
import com.it.demo6.service.ChatMessageService;
import com.it.demo6.service.UserService;
import lombok.Getter;
import org.apache.ibatis.annotations.Param;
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
   @Autowired
    ChatMessageService chatMessageService;





    public UserController(UserService userService) {
        this.userService = userService;
    }

    /**
     * 注册：支持同时上传头像（multipart/form-data）
     * file 可选：前端没选头像时不传该字段，由 Service 层赋默认头像 /upload/img.png
     */
    @PostMapping("/register")
    public Result<?> register(User user,
                              @RequestParam(value = "file", required = false) MultipartFile file) {
        try {
            return userService.register(user, file);
        } catch (RuntimeException e) {
            // 例如图片格式不支持、保存失败等
            return Result.error(e.getMessage());
        }
    }
    @PostMapping("/login")
    public Result<?> login(User user){
        return userService.login(user);
    }

    /**
     * 获取当前登录用户信息（用户名、手机号、角色、头像）
     * 前端“我的”页加载时调用，用于回显数据库里的真实头像
     */
    @GetMapping("/info")
    public Result<?> info(@RequestAttribute("currentUserId") Integer currentUserId){
        return userService.getUserInfo(currentUserId);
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
            // data 与 newAvatarUrl 同时返回，兼容新旧前端读取方式
            return Result.success(newAvatarUrl);
        } catch (RuntimeException e) {
            return Result.error(e.getMessage());
        }
    }
    @PostMapping("/chat")
    public Result<?> chatMessage(ChatMessage msg,
                                 @RequestAttribute("currentUserId") Integer senderId){
        return chatMessageService.sendMessage(msg,senderId);
    }

    /**
     * 聊天历史记录：拉取当前登录用户与对方在某个商品下的双向消息（按时间正序）
     * 进入聊天页时回显历史；实时消息仍由 WebSocket 推送，对方离线也不会丢
     */
    @GetMapping("/chat/history")
    public Result<?> chatHistory(@RequestParam("otherId") Integer otherId,
                                 @RequestParam("goodsId") Integer goodsId,
                                 @RequestAttribute("currentUserId") Integer currentUserId){
        if (otherId.equals(currentUserId)) {
            return Result.error("不能和自己聊天");
        }
        return chatMessageService.getHistoryMessage(currentUserId, otherId, goodsId);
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

    /**
     * 个人中心设置：修改姓名 / 手机号 / 密码
     * newPassword 为空时只修改资料；非空时会校验旧密码
     */
    @PostMapping({"/updateInfo"})
    public Result<?> setting(PasswordDTO dto, User user, @RequestAttribute("currentUserId") Integer userId){
        return userService.update(dto, user, userId);
    }
    /**
     * 收藏商品：POST /user/favorite?goodsId=xxx
     * 收藏人身份由 JWT 拦截器解析后放入 currentUserId，前端只传商品 ID
     */
    @PostMapping("/favorite")
    public Result<?> myFavorite(@RequestParam("goodsId") Integer goodsId,
                                @RequestAttribute("currentUserId") Integer userId) {
        return userService.myFavorite(goodsId, userId);
    }

    /** 取消收藏：DELETE /user/favorite?goodsId=xxx */
    @DeleteMapping("/favorite")
    public Result<?> cancelFavorite(@RequestParam("goodsId") Integer goodsId,
                                    @RequestAttribute("currentUserId") Integer userId) {
        return userService.cancelFavorite(goodsId, userId);
    }

    /** 我的收藏列表：GET /user/favorite/list，供个人中心收藏面板使用 */
    @GetMapping("/favorite/list")
    public Result<?> favoriteList(@RequestAttribute("currentUserId") Integer userId) {
        return userService.listFavorites(userId);
    }

    /** 商品详情页回显收藏状态：GET /user/favorite/status?goodsId=xxx，返回 true/false */
    @GetMapping("/favorite/status")
    public Result<?> favoriteStatus(@RequestParam("goodsId") Integer goodsId,
                                    @RequestAttribute("currentUserId") Integer userId) {
        return userService.isFavorite(goodsId, userId);
    }
    @PostMapping("/myAddress")
    public Result<?> favoriteStatus(Address address, @RequestAttribute("currentUserId") Integer userId){
        return userService.insertMyAddress(address,userId);
    }


}
