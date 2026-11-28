package com.it.demo6.entity;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 会话列表项（不是数据库表，而是聚合查询结果）
 * 每个会话由「商品 + 对方用户」唯一确定
 */
@Data
public class ChatSession {
    /** 关联商品 ID */
    private Integer goodsId;
    /** 对方用户 ID */
    private Integer otherId;
    /** 对方昵称（LEFT JOIN it 表带出） */
    private String userName;
    /** 对方头像（可能为 null，前端统一兜底） */
    private String avatar;
    /** 商品标题（LEFT JOIN goods 表带出） */
    private String goodsName;
    /** 该会话最后一条消息内容 */
    private String lastContent;
    /** 最后一条消息时间 */
    private LocalDateTime lastTime;
    /** 当前用户在该会话中的未读消息数 */
    private Integer unreadCount;
}
