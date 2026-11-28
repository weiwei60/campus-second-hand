package com.it.demo6.mapper;

import com.it.demo6.dto.OrderVO;
import com.it.demo6.entity.Order;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface OrdersMapper {
    int insertOrder(Order order);

    /**
     * 我买到的：按买家 ID 查询订单，并 LEFT JOIN goods / goods_image 带出商品名称与首图
     */
    List<OrderVO> selectBoughtOrders(@Param("buyerId") Integer buyerId);
}
