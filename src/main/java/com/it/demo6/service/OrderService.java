package com.it.demo6.service;

import com.it.demo6.common.Result;

public interface OrderService {
    /**
     * 下单：返回完整的 Order 对象，方便前端直接拿订单号、金额做提示
     */
    Result<?> createOrder(Integer goodsId, Integer buyerId);

    /**
     * 我买到的：按买家 ID 查询订单列表（含商品名称与首图）
     */
    Result<?> myBought(Integer buyerId);
}
