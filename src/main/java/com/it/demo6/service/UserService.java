package com.it.demo6.service;

import com.it.demo6.common.Result;
import com.it.demo6.entity.Goods;
import com.it.demo6.entity.User;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.multipart.MultipartFile;

import java.text.DateFormat;
import java.util.List;

@Service
public interface UserService {
    Result<?> register(User user);
    Result<?> login(User user);
    Result<?>  userList(User user);
    Result<?>  insertGoods(Goods goods, Integer userId);
    String updateAvatar(MultipartFile multipartFile,Integer currentUserId);
}
