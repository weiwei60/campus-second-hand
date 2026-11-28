package com.it.demo6.controller;

import com.it.demo6.common.Result;
import com.it.demo6.service.OrderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@CrossOrigin // 与其他业务控制器保持一致：允许前端页面（如 IDEA 63342 端口、127.0.0.1）跨域调用
@RequestMapping("/order")
public class OrderController {
    @Autowired
    OrderService orderService;

    /**
     * 下单：POST /order/create?goodsId=xxx
     * 返回完整 Order 对象（orderNo、totalPrice、status、createTime 等）
     */
    @PostMapping("/create")
    public Result<?> create(Integer goodsId, @RequestAttribute("currentUserId") Integer buyerId){
        return orderService.createOrder(goodsId,buyerId);
    }

    /**
     * 我买到的：GET /order/myBought
     * 买家 ID 从 JWT 拦截器写入的 request 属性中取，前端不需要也不能传
     */
    @GetMapping("/myBought")
    public Result<?> myBought(@RequestAttribute("currentUserId") Integer buyerId){
        return orderService.myBought(buyerId);
    }
}
