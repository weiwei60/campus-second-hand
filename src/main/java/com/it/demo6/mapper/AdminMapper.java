package com.it.demo6.mapper;

import com.it.demo6.entity.User;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface AdminMapper {
    List<User> selectUserList();
    void updateUser(@Param("userId") Integer userId,@Param("status") Integer status);
}
