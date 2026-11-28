package com.it.demo6.entity;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
public class Order {
    private Integer id;
    private String orderNo;      // 订单号
    private Integer goodsId;     // 商品ID
    private Integer buyerId;     // 买家ID
    private Integer sellerId;    // 卖家ID
    private BigDecimal totalPrice; // 总价
    private Integer status;      // 0待付款 1已付款 2已发货 3已完成 4已取消

    // 下单时间：原来写成 DateFormat（格式化工具，不是时间类型），无法映射数据库 datetime，
    // 这里改为 LocalDateTime，并指定 JSON 输出格式，保证下单接口能直接返回可展示的时间
    @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss", timezone = "GMT+8")
    private LocalDateTime createTime;
}