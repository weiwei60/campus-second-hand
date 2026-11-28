package com.it.demo6.service.Impl;

import com.it.demo6.common.Result;
import com.it.demo6.dto.OrderVO;
import com.it.demo6.entity.Goods;
import com.it.demo6.entity.Order;
import com.it.demo6.entity.User;
import com.it.demo6.mapper.GoodsMapper;
import com.it.demo6.mapper.OrdersMapper;
import com.it.demo6.mapper.UserMapper;
import com.it.demo6.service.OrderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class OrderServiceImpl implements OrderService {
    @Autowired GoodsMapper goodsMapper;
    @Autowired
    UserMapper userMapper;
    @Autowired
    OrdersMapper ordersMapper;


    @Override
    public Result<?> createOrder(Integer goodsId, Integer buyerId) {
        User current = userMapper.selectById(buyerId);
        if (current == null) {
            return Result.error("用户不存在，请重新登录");
        }

        Goods goods = goodsMapper.selectById(goodsId);

        // 2. 校验商品是否存在
        if (goods == null) {
            return Result.error("商品不存在或已下架");
        }

        // 3. 校验状态（这就是你刚才问的，怎么拦截已售出的商品）
        if (goods.getStatus() != null && goods.getStatus() == 1) {
            return Result.error("商品已售出，请看看别的吧");
        }

        // 4. 校验不能买自己的商品
        if (goods.getUserId().equals(buyerId)) {
            return Result.error("不能购买自己发布的商品");
        }

        // 5. 🔥 核心：所有校验通过后，最后再扣库存！
        int rows = goodsMapper.deductStock(goodsId);
        if (rows == 0) {
            // 走到这里，说明校验时还有库存，但点扣减那一瞬间被别人抢走了
            return Result.error("手慢了，商品刚被别人抢走");
        }

        // 6. 生成订单
        Order order = new Order();
        order.setOrderNo(UUID.randomUUID().toString().replace("-", ""));
        order.setBuyerId(buyerId);
        order.setGoodsId(goodsId);
        order.setSellerId(goods.getUserId());
        order.setTotalPrice(goods.getPrice());
        order.setStatus(0); // 0待支付
        order.setCreateTime(LocalDateTime.now()); // 下单时间随订单一起写入，接口能直接返回



        // 插入数据库
        ordersMapper.insertOrder(order);

        // 7. 返回完整订单对象：前端拿 orderNo / totalPrice 做下单成功提示
        return Result.defaultSuccess(order);
    }

    @Override
    public Result<?> myBought(Integer buyerId) {
        // 联表查询在 order.xml 的 selectBoughtOrders 中完成，
        // 返回的是 OrderVO，不会把商品字段混进 Order 实体
        List<OrderVO> list = ordersMapper.selectBoughtOrders(buyerId);
        return Result.selectSuccess(list);
    }
}
