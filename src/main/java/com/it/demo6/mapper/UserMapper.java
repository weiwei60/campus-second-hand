package com.it.demo6.mapper;

import com.it.demo6.entity.Goods;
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
    //管理员查询所有用户信息
    List<User> selectUserList();
    //插入商品信息
    void insertGoods(Goods goods);

    int updateAvatar(@Param("userId") Integer currentUserId,@Param("avatarUrl") String avatarUrl);
}
