package com.it.demo6.mapper;

import com.it.demo6.entity.Goods;
import com.it.demo6.entity.GoodsImage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface GoodsMapper {
    int insertImg(GoodsImage goodsImage);
    void insertGoods(Goods goods);

    /**
     * 查询全站商品（LEFT JOIN 用户表带出发布人昵称），按创建时间倒序
     * 图片集合不在这里联表查，交给 GoodsImageMapper 按商品 ID 单独查，避免一对多结果集重复
     */
    List<Goods> selectByPage(@Param("offset") Integer offset,@Param("pageSize") Integer pageSize);

    /**
     * 查询某个用户发布的商品，供个人中心“我的发布”使用
     */
    List<Goods> selectByUserId(@Param("userId") Integer userId);

    /**
     * 按主键查询单个商品，供商品详情页使用
     */
    Goods selectById(@Param("id") Integer id);

    /**
     * 编辑商品：只更新 name/description/price/stock 四列，返回受影响行数
     */
    int updateGoods(Goods goods);
    // 🔥 核心：乐观锁扣库存。WHERE 条件里加了 stock > 0，保证不会扣成负数

    int deductStock(@Param("goodsId") Integer goodsId);
    int updateGoodsStatus(@Param("goodsId") Integer goodsId);
    List<Goods> searchGoods(@Param("keyword") String keyword,
                            @Param("offset") Integer offset,
                            @Param("pageSize") Integer pageSize);
    // 统计模糊查询的总条数（前端分页必须用）
    @Select("SELECT COUNT(*) FROM goods g WHERE (g.name LIKE CONCAT('%', #{keyword}, '%') OR g.description LIKE CONCAT('%', #{keyword}, '%')) AND g.status = 0")
    int countSearchGoods(@Param("keyword") String keyword);
}
