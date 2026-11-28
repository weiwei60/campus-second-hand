package com.it.demo6.service.Impl;

import com.it.demo6.common.Result;
import com.it.demo6.entity.User;
import com.it.demo6.mapper.AdminMapper;
import com.it.demo6.mapper.UserMapper;
import com.it.demo6.service.AdminService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestAttribute;

import java.util.List;
@Service
public class AdminServiceImpl implements AdminService {
@Autowired
    AdminMapper adminMapper;
@Autowired
UserMapper userMapper;
    @Override
    //查询用户列表

    public Result<?> userList() {

        List<User> list = adminMapper.selectUserList();
        for (User u : list) {
            u.setPassword(null);
        }
        return Result.selectSuccess(list);
    }
    @Override
    //管理员修改指定用户的状态（1 启用 / 0 禁用）
    public Result<?> updateStatus(Integer currentUserId,String role,Integer targetUserId,Integer status){
      //1. 只有 1 号用户或 admin 角色才能操作
      if(currentUserId==null||(!Integer.valueOf(1).equals(currentUserId))&&!"admin".equals(role)){
          return Result.error("错误");
      }
      //2. 状态只能是 0 或 1
      if(status==null||(status!=0&&status!=1)){
          return Result.error("状态不合法");
      }
      //3. 不能修改自己的状态
      if(currentUserId.equals(targetUserId)){
          return Result.error("不能修改自己的状态");
      }
      //4. 目标用户必须存在
      User targetUser = userMapper.selectById(targetUserId);
      if (targetUser==null){
          return Result.error("用户不存在");
      }
      //5. 更新的是目标用户，不是当前管理员
      adminMapper.updateUser(targetUserId,status);
      return Result.defaultSuccess("success");
    }
}
