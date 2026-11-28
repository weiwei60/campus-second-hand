package com.it.demo6.mapper;

import com.it.demo6.entity.GoodsImage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/**
 * 商品图片表 goods_image 的 Mapper
 * 商品列表 / 详情需要按商品 ID 批量取出图片集合，再回填到 Goods.imageList
 */
@Mapper
public interface GoodsImageMapper {

    /**
     * 根据商品 ID 查询该商品的全部图片（按插入顺序，第一张即封面图）
     */
    List<GoodsImage> selectByGoodsId(@Param("goodsId") Integer goodsId);

    /**
     * 批量删除某商品下的指定图片：SQL 同时限定 goods_id 与 id 列表，
     * 避免传入不属于该商品的 image id 越权删除别人的图
     */
    int deleteByIds(@Param("goodsId") Integer goodsId, @Param("ids") List<Integer> ids);
}
