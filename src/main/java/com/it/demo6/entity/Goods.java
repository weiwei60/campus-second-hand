package com.it.demo6.entity;



import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import com.baomidou.mybatisplus.annotation.TableField;
import lombok.Data;

@Data // 使用 Lombok 自动生成 get/set
public class Goods {
    private Integer id;
    private String name;
    private String description;
    private BigDecimal price; // 钱一定要用 BigDecimal，不能用 double（会精度丢失）
    private Integer stock;
    private Integer userId;
    private String createTime;
    /** 发布人昵称：由 SQL LEFT JOIN 用户表带出，数据库 goods 表没有这一列 */
    private String userName;
    @TableField(exist = false)
    private List<GoodsImage> imageList;
    private Integer status;  //0在售 1已卖出

}
