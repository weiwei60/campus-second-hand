package com.it.demo6.mapper;

import com.it.demo6.entity.Goods;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface FavouriteMapper {
    /**
     * 新增收藏记录；使用 INSERT IGNORE 配合唯一索引，
     * 重复收藏时不会报错也不会产生重复行
     */
    int insertFavorite(@Param("userId") Integer userId, @Param("goodsId") Integer goodsId);

    /** 取消收藏：只删当前用户自己的那条记录 */
    int deleteFavorite(@Param("userId") Integer userId, @Param("goodsId") Integer goodsId);

    /** 查询是否已收藏：返回 1 表示已收藏，0 表示未收藏 */
    int countFavorite(@Param("userId") Integer userId, @Param("goodsId") Integer goodsId);

    /**
     * 我的收藏商品列表：联表带出商品信息和发布人昵称，按收藏时间倒序
     * imageList 由 Service 层按商品 ID 单独回填
     */
    List<Goods> selectFavoriteGoods(@Param("userId") Integer userId);
}
