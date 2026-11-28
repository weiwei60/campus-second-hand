package com.it.demo6.mapper;

import com.it.demo6.entity.ChatMessage;
import com.it.demo6.entity.ChatSession;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ChatMessageMapper {
    int insertMessage(ChatMessage chatMessage);
    List<ChatMessage> findChatHistory(@Param("userId")Integer userId,@Param("otherId")Integer otherId,@Param("goodsId")Integer goodsId);

    /**
     * 当前用户的会话列表：按「商品 + 对方用户」分组，只取每组最新一条消息，
     * 同时带出对方昵称/头像、商品标题和未读数
     */
    List<ChatSession> selectMySessions(@Param("userId") Integer userId);

    /** 把某个会话里对方发给我的消息标为已读 */
    int markRead(@Param("userId") Integer userId,
                 @Param("otherId") Integer otherId,
                 @Param("goodsId") Integer goodsId);

    /** 把我的全部未读消息标为已读 */
    int markAllRead(@Param("userId") Integer userId);
}
