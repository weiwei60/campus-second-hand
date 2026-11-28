package com.it.demo6.entity;

import lombok.Data;

/**
 * 商品收藏记录，对应数据库 user_favorite 表
 * user_id + goods_id 建唯一索引，同一个用户对同一件商品只会有一条记录
 */
@Data
public class Favorite {
    private Integer id;
    private Integer userId;
    private Integer goodsId;
    /** 收藏时间：由数据库 DEFAULT CURRENT_TIMESTAMP 自动填充 */
    private String createTime;
}
