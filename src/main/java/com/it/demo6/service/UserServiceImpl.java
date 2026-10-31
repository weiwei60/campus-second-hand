package com.it.demo6.service;

import com.it.demo6.common.JwtUtil;
import com.it.demo6.common.Result;
import com.it.demo6.entity.Goods;
import com.it.demo6.entity.User;
import com.it.demo6.mapper.UserMapper;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.beans.factory.annotation.Value;

import javax.xml.crypto.Data;
import java.io.File;
import java.io.IOException;
import java.text.DateFormat;
import java.text.FieldPosition;
import java.text.Format;
import java.text.ParsePosition;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class UserServiceImpl implements UserService {

    @Autowired UserMapper userMapper;
    @Autowired
    JwtUtil jwtUtil;
    Date date = new Date();
    DateFormat dateFormat = DateFormat.getDateTimeInstance(DateFormat.MEDIUM,DateFormat.MEDIUM);
    @Value("${file.upload-dir}")
    private String uploadDir;
//    @Override
//    public Result<?> register(User user) {
//
//        if(user.){
//
//        }
//        userMapper.insert(user);
//        return Result.signSuccess("注册成功");
//    }

    @Override
    public Result<?> login(User user) {
        if (user.getName() == null || user.getName().isBlank()) {
            return Result.error("姓名不能为空!");
        }
        // 数据库 user_name 是 varchar(4)，这里保持一致，避免插入时报 Data too long
        if (user.getName().length() >10) {
            return Result.error("姓名太长，最多 10 个字");
        }
        if (user.getPhone() == null || user.getPhone().isBlank()) {
            return Result.error("手机号不能为空");
        }
        // matches=true 表示格式正确，所以要取反后才报错
        if (!user.getPhone().matches("^1[3-9]\\d{9}$")) {
            return Result.error("手机号格式不对");
        }
        if (user.getPassword() == null || user.getPassword().isBlank()) {
            return Result.error("密码不能为空");
        }
        if (!user.getPassword().matches("^[a-zA-Z0-9@%?]{8,}$")) {
            return Result.error("密码只能包含字母、数字和 @%?，长度至少8位");
        }

        User s = userMapper.selectByNameAndPhone(user);
        if (s == null) {
            return Result.error("账户不存在");
        }

        if (!Objects.equals(user.getPassword(), s.getPassword())) {
            return Result.error("密码不正确！");
        }


        s.setPassword(null);
        String token = jwtUtil.generateToken(s.getId(),s.getName(),s.getRole());
        Map<String,Object> data = new HashMap<>();
        data.put("token",token);
        data.put("role",s.getRole());
        data.put("userName",s.getName());
        return Result.loginSuccess("登录成功",data);
    }

    /**
     * 注册和登录共用的参数校验，返回 null 表示校验通过
     */
    @Override
    public Result<?> register(User user) {
       if (user.getName() == null || user.getName().isBlank()) {
           return Result.error("姓名不能为空!");
       }
       // 数据库 user_name 是 varchar(4)，这里保持一致，避免插入时报 Data too long
       if (user.getName().length()>10) {
           return Result.error("姓名太长，最多10个字");
       }
       if (user.getPhone() == null || user.getPhone().isBlank()) {
           return Result.error("手机号不能为空");
       }
       // matches=true 表示格式正确，所以要取反后才报错
       if (!user.getPhone().matches("^1[3-9]\\d{9}$")) {
           return Result.error("手机号格式不对");
       }
       if (user.getPassword() == null || user.getPassword().isBlank()) {
           return Result.error("密码不能为空");
       }
       if (!user.getPassword().matches("^[a-zA-Z0-9@%?]{8,}$")) {
           return Result.error("密码只能包含字母、数字和 @%?，长度至少8位");
       }
        User existUser = userMapper.selectByPhone(user.getPhone());
        if(existUser!=null){
            return Result.error("手机号已经被注册");
        }
        user.setSetTime(dateFormat.format(date));
        user.setRole("user");

        userMapper.insert(user);
        return Result.signSuccess("注册成功");
    }
    @Override
    public Result<?> userList(User user){
      List<User> list = userMapper.selectUserList();
      for(User u:list){
          u.setPassword(null);
      }
      return Result.selectSuccess(list);

    }
    public Result<?> insertGoods(Goods goods, Integer userId){

        if(goods!=null){
            goods.setCreateTime(dateFormat.format(date));
            goods.setUserId(userId);
            userMapper.insertGoods(goods);
            System.out.println(goods);
            return Result.insertSuccess();
        }
        return Result.error("商品信息不能为空！");
    }


    @Override
    public String updateAvatar(MultipartFile file, Integer currentUserId) {


        if (file == null || file.isEmpty()) {
            throw new RuntimeException("上传的文件不能为空");
        }

        // 1. 安全校验：只允许上传图片
        String originalFilename = file.getOriginalFilename();
        String lowerName = originalFilename == null ? "" : originalFilename.toLowerCase();
        if (!(lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") ||
                lowerName.endsWith(".png") || lowerName.endsWith(".gif"))) {
            throw new RuntimeException("只能上传 JPG/PNG/GIF 格式的图片");
        }

        // 2. 生成纯 ASCII 的新文件名：UUID + 小写扩展名
        //    原文件名可能带中文/空格，直接拼进 URL 会出现编码问题导致图片 404
        String ext = lowerName.substring(lowerName.lastIndexOf('.'));
        String newFileName = UUID.randomUUID().toString().replace("-", "") + ext;
        File destFile = new File(uploadDir + newFileName);

        // 3. 如果目录不存在，先创建目录
        if (!destFile.getParentFile().exists()) {
            destFile.getParentFile().mkdirs();
        }

        try {
            // 4. 把文件保存到本地硬盘
            file.transferTo(destFile);
        } catch (IOException e) {
            throw new RuntimeException("图片保存失败，请稍后再试");
        }

        // 5. 拼接可访问的 URL (这里加了 /upload/ 前缀，对应你的静态资源映射)
        String avatarUrl = "/upload/" + newFileName;

        // 6. 更新数据库
        User updateUser = new User();
        updateUser.setId(currentUserId);
        updateUser.setAvatar(avatarUrl);

        // 如果你是用 MyBatis-Plus，这里直接用 updateById
        // 如果你是自己写 SQL，记得写一个 updateAvatar 的 SQL
        userMapper.updateAvatar(currentUserId, avatarUrl);

        // 7. (可选但很专业) 删除旧头像文件
        // 逻辑：先查出旧头像路径，如果存在且不是默认头像，就去硬盘里把它删了。

        // 8. 返回新头像 URL
        return avatarUrl;

}}
