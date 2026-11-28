package com.it.demo6.service.Impl;

import com.it.demo6.common.JwtUtil;
import com.it.demo6.common.Result;
import com.it.demo6.entity.*;
import com.it.demo6.mapper.*;

import com.it.demo6.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.beans.factory.annotation.Value;

import java.io.File;
import java.io.IOException;
import java.text.DateFormat;
import java.util.*;

@Service
public class UserServiceImpl implements UserService {

    /** 新用户没有上传头像时使用的默认头像，对应 WebMvcConfig 中 /upload/** 的静态资源映射 */
    private static final String DEFAULT_AVATAR = "/upload/img.png";
    /** 上传图片的访问前缀，必须与 WebMvcConfig 的资源映射 /upload/** 保持一致 */
    private static final String UPLOAD_URL_PREFIX = "/upload/";

    @Autowired UserMapper userMapper;
    @Autowired JwtUtil jwtUtil;
    @Autowired GoodsMapper goodsMapper;
    @Autowired
    FavouriteMapper favouriteMapper;
    @Autowired GoodsImageMapper goodsImageMapper;
    @Autowired AddressMapper addressMapper;
    Date date = new Date();
    DateFormat dateFormat = DateFormat.getDateTimeInstance(DateFormat.MEDIUM,DateFormat.MEDIUM);
    @Value("${file.upload-dir}")
    private String uploadDir;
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
        data.put("id",s.getId());
        data.put("phone",s.getPhone());
        // 老用户 avatar 可能为空，这里统一返回默认头像，前端可直接展示
        data.put("avatar", (s.getAvatar() == null || s.getAvatar().isBlank()) ? DEFAULT_AVATAR : s.getAvatar());
        return Result.loginSuccess("登录成功",data);
    }

    /**
     * 注册和登录共用的参数校验，返回 null 表示校验通过
     */
    @Override
    public Result<?> register(User user, MultipartFile file) {

       if (user.getName() == null || user.getName().isBlank()) {
           return Result.error("姓名不能为空!");
       }
        if("admin".equals(user.getName())){
            return Result.error("姓名不合法，请退出！");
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
        // 注册时选了头像就先保存文件；没选（或传了空串）则强制落库默认头像
        if (file != null && !file.isEmpty()) {
            user.setAvatar(saveImage(file));
        } else if (user.getAvatar() == null || user.getAvatar().isBlank()) {
            user.setAvatar(DEFAULT_AVATAR);
        }

        userMapper.insert(user);
        return Result.signSuccess("注册成功");
    }

    /**
     * 查询当前登录用户的信息（含头像），供前端页面加载时回显头像
     */
    @Override
    public Result<?> getUserInfo(Integer userId) {
        User user = userMapper.selectById(userId);
        if (user == null) {
            return Result.error("用户不存在");
        }
        user.setPassword(null);
        if (user.getAvatar() == null || user.getAvatar().isBlank()) {
            user.setAvatar(DEFAULT_AVATAR);
        }
        return Result.selectSuccess(user);
    }




    @Override
    public String updateAvatar(MultipartFile file, Integer currentUserId) {
        if (file == null || file.isEmpty()) {
            throw new RuntimeException("上传的文件不能为空");
        }

        // 1. 保存图片，拿到可访问的相对路径
        String avatarUrl = saveImage(file);

        // 2. 更新数据库（user.xml 中的 updateAvatar 语句）
        userMapper.updateAvatar(currentUserId, avatarUrl);

        // 3. 返回新头像 URL，前端拿到后立即刷新 <img> 并写入 localStorage
        return avatarUrl;
    }

    /**
     * 把上传的图片保存到 upload 目录，返回可访问的相对路径（/upload/xxx.jpg）
     * 注册时选头像、个人中心换头像都复用这一份逻辑
     */
    private String saveImage(MultipartFile file) {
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
        // 用 File(dir, name) 拼接，避免 application.yml 里 upload-dir 少了结尾的 / 时存错位置
        File dir = new File(uploadDir);
        File destFile = new File(dir, newFileName);

        // 3. 如果目录不存在，先创建目录
        if (!dir.exists()) {
            dir.mkdirs();
        }

        try {
            // 4. 把文件保存到本地硬盘
            file.transferTo(destFile);
        } catch (IOException e) {
            throw new RuntimeException("图片保存失败，请稍后再试");
        }

        // 5. 拼接可访问的 URL：前缀必须与 WebMvcConfig 的 /upload/** 映射、
        //    JwtInterceptor 的放行前缀完全一致，否则图片会 404/401，前端只能回退默认头像
        return UPLOAD_URL_PREFIX + newFileName;
    }
    @Override
    public Result<?> update(PasswordDTO dto, User user, Integer userId) {
        // 1. 当前用户必须存在（userId 来自 Token，不接受前端传入）
        User current = userMapper.selectById(userId);
        if (current == null) {
            return Result.error("用户不存在，请重新登录");
        }

        // 2. 资料校验：只校验前端真正传了的字段，没传（空）表示不修改
        String name = user == null ? null : user.getName();
        String phone = user == null ? null : user.getPhone();

        if (name != null && !name.isBlank()) {
            name = name.trim();
            if (name.length() > 10) {
                return Result.error("姓名太长，最多10个字");
            }
            // 与原值相同视为“不修改”，否则保留新值去更新
            if (name.equals(current.getName())) {
                name = null;
            }
        } else {
            // 前端没传或传空串：不修改昵称，不能直接报错
            name = null;
        }

        if (phone != null && !phone.isBlank()) {
            phone = phone.trim();
            if (!phone.matches("^1[3-9]\\d{9}$")) {
                return Result.error("手机号格式不对");
            }
            if (phone.equals(current.getPhone())) {
                // 与原值相同视为“不修改”，直接跳过
                phone = null;
            } else {
                // 只有真的换成新号码时才查重（查重时必须排除自己）
                User exist = userMapper.selectByPhone(phone);
                if (exist != null && !Objects.equals(exist.getId(), userId)) {
                    return Result.error("手机号已经被注册");
                }
            }
        } else {
            // 前端没传或传空串：不修改手机号，不能直接报错
            phone = null;
        }

        // 3. 密码校验：newPassword 为空表示本次只改资料、不改密码
        String newPassword = dto == null ? null : dto.getNewPassword();
        if (newPassword != null && !newPassword.isBlank()) {
            String oldPassword = dto.getOldPassword();
            if (oldPassword == null || oldPassword.isBlank()) {
                return Result.error("请输入旧密码");
            }
            // 原密码取自数据库当前记录，用 Objects.equals 避免 NPE
            if (!Objects.equals(current.getPassword(), oldPassword)) {
                return Result.error("旧密码不正确");
            }
            if (!newPassword.matches("^[a-zA-Z0-9@%?]{8,}$")) {
                return Result.error("密码只能包含字母、数字和 @%?，长度至少8位");
            }
            if (newPassword.equals(current.getPassword())) {
                return Result.error("新密码不能与旧密码相同");
            }
        } else {
            newPassword = null;
        }

        // 4. 三个字段都没传，直接提示，避免执行一条空的 UPDATE
        if (name == null && phone == null && newPassword == null) {
            return Result.error("没有需要修改的内容");
        }

        // 5. 动态更新非空字段，防止把未修改的列覆盖成 null / 空串
        userMapper.update(userId, name, phone, newPassword);

        // 6. 返回最新资料（屏蔽密码），前端可直接回显
        current.setName(name == null ? current.getName() : name);
        current.setPhone(phone == null ? current.getPhone() : phone);
        current.setPassword(null);
        return Result.defaultSuccess(current);
    }
    @Override
    public Result<Object> myFavorite(Integer goodsId, Integer currentUserId) {
        if (currentUserId == null) {
            return Result.error("请先登录");
        }
        if (goodsId == null) {
            return Result.error("商品 ID 不能为空");
        }
        Goods goods = goodsMapper.selectById(goodsId);
        if (goods == null) {
            return Result.error("该商品已下架");
        }
        if (Objects.equals(goods.getUserId(), currentUserId)) {
            return Result.error("不能收藏自己发布的商品！");
        }
        // INSERT IGNORE + 唯一索引 uk_user_goods：重复收藏不报错也不产生重复行
//        favoriteMapper.insertFavorite(currentUserId, goodsId);
//        return Result.defaultSuccess(goods);
        favouriteMapper.insertFavorite(currentUserId,goodsId);
        return Result.defaultSuccess("收藏成功");

    }

    @Override
    public Result<?> cancelFavorite(Integer goodsId, Integer currentUserId) {
        if (currentUserId == null) {
            return Result.error("请先登录");
        }
        if (goodsId == null) {
            return Result.error("商品 ID 不能为空");
        }
        // user_id 限定在 SQL 的 WHERE 中，只能删除自己的收藏记录
        favouriteMapper.deleteFavorite(currentUserId, goodsId);
        return Result.defaultSuccess(goodsId);
    }

    @Override
    public Result<?> listFavorites(Integer currentUserId) {
        if (currentUserId == null) {
            return Result.error("请先登录");
        }
//        List<Goods> list = favoriteMapper.selectFavoriteGoods(currentUserId);
//        // 图片集合单独按商品 ID 回填，避免一对多联表产生重复商品行
//        for (Goods goods : list) {
//            List<GoodsImage> images = goodsImageMapper.selectByGoodsId(goods.getId());
//            goods.setImageList(images == null ? new ArrayList<>() : images);
//        }
//        return Result.selectSuccess(list);
        List<Goods> goodsList = favouriteMapper.selectFavoriteGoods(currentUserId);
        for (Goods goods : goodsList){
            List<GoodsImage> images = goodsImageMapper.selectByGoodsId(goods.getId());
            goods.setImageList(images==null?new ArrayList<>():images);
        }
        return Result.defaultSuccess(goodsList);
    }

    @Override
    public Result<?> isFavorite(Integer goodsId, Integer currentUserId) {
        if (goodsId == null || currentUserId == null) {
            return Result.defaultSuccess(false);
        }
        return Result.defaultSuccess(favouriteMapper.countFavorite(currentUserId, goodsId) > 0);
    }
    public Result<?> insertMyAddress(Address address,Integer currentUserId ){
     if(currentUserId==null){
         return Result.error("请先登录!");
     }
     
     // 单参数实体：userId 先写入实体，XML 中的 #{userId}、#{myAddress} 才能按实体属性解析
     address.setUserId(currentUserId);
     addressMapper.insertAddress(address);
        return Result.defaultSuccess("success");
    }
//    public Result<?> updateMyAddress(Integer currentUserId,Integer id){
//        if (id!=null&&currentUserId!=null){
//
//        }
//    }


}
