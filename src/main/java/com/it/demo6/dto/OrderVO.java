package com.it.demo6.dto;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 订单视图对象（“我买到的”列表专用）
 * <p>
 * 由 orders LEFT JOIN goods LEFT JOIN goods_image（取第一张图）查询得到，
 * 只承载前端展示需要的字段，避免把商品名称、图片等字段塞进 Order 实体，
 * 污染订单表本身的映射关系。
 */
@Data
public class OrderVO {
    private Integer id;            // 订单主键
    private String orderNo;        // 订单号
    private Integer goodsId;       // 商品 ID
    private String goodsName;      // 商品名称（来自 goods.name）
    private String goodsImage;     // 商品首图（来自 goods_image.image_url）
    private BigDecimal totalPrice; // 订单总金额
    private Integer status;        // 0待付款 1已付款 2已发货 3已完成 4已取消
    private String createTime;     // 下单时间（SQL 中已格式化为 yyyy-MM-dd HH:mm:ss）
}
