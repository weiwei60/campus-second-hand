package com.it.demo6.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data

    public class ChatMessage {
        private Integer id;
        private Integer senderId;
        private Integer receiverId;
        private Integer goodsId;
        private String content;
        private Integer isRead;
        private LocalDateTime createTime;
    }

