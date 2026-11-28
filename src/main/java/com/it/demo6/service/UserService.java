package com.it.demo6.service;

import com.it.demo6.common.Result;
import com.it.demo6.entity.Address;
import com.it.demo6.entity.Goods;
import com.it.demo6.entity.PasswordDTO;
import com.it.demo6.entity.User;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.multipart.MultipartFile;

import java.text.DateFormat;
import java.util.List;

@Service
public interface UserService {
    Result<?> register(User user, MultipartFile file);
    Result<?> login(User user);

    Result<?> getUserInfo(Integer userId);
    Result<?> update(PasswordDTO dto, User user, Integer userId);
    String updateAvatar(MultipartFile multipartFile,Integer currentUserId);
    /** 收藏商品（已收藏时直接返回成功，不重复插入） */
    Result<?> myFavorite(Integer goodsId,Integer currentUserId);
    /** 取消收藏 */
    Result<?> cancelFavorite(Integer goodsId,Integer currentUserId);
    /** 我的收藏商品列表 */
    Result<?> listFavorites(Integer currentUserId);
    /** 当前用户是否已收藏该商品 */
    Result<?> isFavorite(Integer goodsId,Integer currentUserId);
    Result<?> insertMyAddress(Address address, Integer currentUserId );
}
