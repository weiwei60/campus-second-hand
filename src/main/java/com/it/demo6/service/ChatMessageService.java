package com.it.demo6.service;

import com.it.demo6.common.Result;
import com.it.demo6.entity.ChatMessage;

public interface ChatMessageService {
    Result<?> sendMessage(ChatMessage msg, Integer senderId);
    Result<?> getHistoryMessage(Integer userId,Integer otherId,Integer goodsId );

    /** 当前用户的会话列表（按商品 + 对方用户聚合） */
    Result<?> getMySession(Integer userId);

    /** 把某个会话里对方发给我的消息标为已读 */
    Result<?> markRead(Integer userId, Integer otherId, Integer goodsId);

    /** 把我的全部未读消息标为已读 */
    Result<?> markAllRead(Integer userId);
}
