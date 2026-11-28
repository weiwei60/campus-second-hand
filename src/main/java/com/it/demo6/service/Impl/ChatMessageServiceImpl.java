package com.it.demo6.service.Impl;

import com.it.demo6.common.ChatWebSocketServer;
import com.it.demo6.common.Result;
import com.it.demo6.entity.ChatMessage;
import com.it.demo6.entity.ChatSession;
import com.it.demo6.mapper.ChatMessageMapper;
import com.it.demo6.service.ChatMessageService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
@Service
public class ChatMessageServiceImpl implements ChatMessageService {
    @Autowired
    ChatMessageMapper chatMessageMapper;
    @Override
    public Result<?> sendMessage(ChatMessage msg,Integer senderId) {
        if(senderId==null){
            return Result.error("请先登录");
        }
        msg.setSenderId(senderId);
        if(msg.getReceiverId()==null||msg.getGoodsId()==null){
           return Result.error("对方账号异常！");

        }
        if (msg.getContent()==null||msg.getContent().trim().isEmpty()){
            return Result.error("消息不能为空");
        }
        int rows = chatMessageMapper.insertMessage(msg);
        if (rows > 0) {
            // 先落库再推送：对方不在线也不会丢消息，下次进聊天拉历史记录就行
            pushToReceiver(msg);
            return Result.defaultSuccess("发送成功");
        }
        return Result.error("发送失败");
    }

    /**
     * 把新消息推给接收者。
     * 手拼 JSON 字符串很危险：消息里只要带个双引号或换行，前端 JSON.parse 就会直接报错，
     * 所以统一交给 ObjectMapper 序列化
     */
    private void pushToReceiver(ChatMessage msg) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("type", "newMsg");
            payload.put("id", msg.getId());
            payload.put("senderId", msg.getSenderId());
            payload.put("receiverId", msg.getReceiverId());
            payload.put("goodsId", msg.getGoodsId());
            payload.put("content", msg.getContent());
            payload.put("createTime", DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss").format(LocalDateTime.now()));

            String jsonMsg = new ObjectMapper().writeValueAsString(payload);
            ChatWebSocketServer.sendMessageToUser(msg.getReceiverId(), jsonMsg);
        } catch (Exception e) {
            // 推送失败不影响 HTTP 结果：消息已经入库了
            e.printStackTrace();
        }
    }

    @Override
    public Result<?> getHistoryMessage(Integer userId,Integer otherId,Integer goodsId ) {
        List<ChatMessage> list = chatMessageMapper.findChatHistory(userId,otherId,goodsId);
        return Result.defaultSuccess(list);

    }

    @Override
    public Result<?> getMySession(Integer userId) {
        if (userId == null) {
            return Result.error("请先登录");
        }
        List<ChatSession> sessions = chatMessageMapper.selectMySessions(userId);
        return Result.defaultSuccess(sessions);
    }

    @Override
    public Result<?> markRead(Integer userId, Integer otherId, Integer goodsId) {
        if (userId == null) {
            return Result.error("请先登录");
        }
        if (otherId == null || goodsId == null) {
            return Result.error("会话参数不完整");
        }
        chatMessageMapper.markRead(userId, otherId, goodsId);
        return Result.defaultSuccess("已读");
    }

    @Override
    public Result<?> markAllRead(Integer userId) {
        if (userId == null) {
            return Result.error("请先登录");
        }
        chatMessageMapper.markAllRead(userId);
        return Result.defaultSuccess("全部已读");
    }
    //发送消息


}
