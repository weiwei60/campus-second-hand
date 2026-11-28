package com.it.demo6.mapper;

import com.it.demo6.entity.Goods;
import com.it.demo6.entity.GoodsImage;
import com.it.demo6.entity.User;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface UserMapper {
    //注册（插入）
    void insert(User user);
    //通过手机号和姓名查询
    User selectByNameAndPhone(User user);
    //检查手机号是否已经被注册
    User selectByPhone(@Param("phone") String phone);
    //根据用户 ID 查询（个人中心回显头像等信息）
    User selectById(@Param("userId") Integer userId);
    //管理员查询所有用户信息

    //更新用户资料（只更新非空字段，动态 <set> 在 user.xml 中实现）
    int update(@Param("userId") Integer userId,
               @Param("name") String name,
               @Param("phone") String phone,
               @Param("password") String password);


    int updateAvatar(@Param("userId") Integer currentUserId,@Param("avatarUrl") String avatarUrl);
}
