package com.it.demo6.controller;

import com.it.demo6.common.Result;
import com.it.demo6.service.ChatMessageService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

/**
 * 聊天会话相关接口
 * 注意：/chat/** 没有在 JwtInterceptor 中放行，必须携带 Authorization Token
 */
@RestController
@CrossOrigin
@RequestMapping("/chat")
public class ChatController {

    @Autowired
    private ChatMessageService chatMessageService;

    /**
     * 当前用户的会话列表
     * 返回：商品 + 对方用户维度的最新消息、对方昵称/头像、未读数
     */
    @GetMapping("/sessions")
    public Result<?> sessions(@RequestAttribute("currentUserId") Integer userId) {
        return chatMessageService.getMySession(userId);
    }

    /**
     * 会话详情：拉取我与对方在某个商品下的双向历史消息（按时间正序）
     * GET /chat/history?otherId=xxx&goodsId=xxx
     * 返回的每条消息都带 senderId，前端据此判断气泡在左（对方）还是右（自己）
     */
    @GetMapping("/history")
    public Result<?> history(@RequestParam("otherId") Integer otherId,
                             @RequestParam("goodsId") Integer goodsId,
                             @RequestAttribute("currentUserId") Integer userId) {
        if (otherId == null || goodsId == null) {
            return Result.error("会话参数不完整");
        }
        if (otherId.equals(userId)) {
            return Result.error("不能和自己聊天");
        }
        return chatMessageService.getHistoryMessage(userId, otherId, goodsId);
    }

    /**
     * 进入某个会话后，把对方发给我的消息标为已读
     */
    @PostMapping("/read")
    public Result<?> markRead(@RequestParam("otherId") Integer otherId,
                              @RequestParam("goodsId") Integer goodsId,
                              @RequestAttribute("currentUserId") Integer userId) {
        return chatMessageService.markRead(userId, otherId, goodsId);
    }

    /**
     * “全部已读”：清空当前用户的全部未读消息
     */
    @PostMapping("/read-all")
    public Result<?> markAllRead(@RequestAttribute("currentUserId") Integer userId) {
        return chatMessageService.markAllRead(userId);
    }
}
