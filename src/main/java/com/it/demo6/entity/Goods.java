package com.it.demo6.entity;



import java.math.BigDecimal;
import java.time.LocalDateTime;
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
}
