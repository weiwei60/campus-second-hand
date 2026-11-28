package com.it.demo6.service;

import com.it.demo6.common.Result;
import com.it.demo6.entity.Goods;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@Service
public interface GoodsService {

    Result<?> insertGoods(Goods goods, Integer userId, MultipartFile[] files);

    /** 发现页：查询全站商品（含每个商品的图片集合） */
    Result<?> getAllGoods(Integer offset,Integer pageSize);

    /** 个人中心：查询当前用户发布的商品（含图片集合） */
    Result<?> getMyGoods(Integer userId);

    /** 商品详情页：按 id 查询单个商品（含图片集合） */
    Result<?> getGoodsDetail(Integer id);
    /**
     * 编辑商品：只有发布人能改，文字信息/删图/追加新图各自按需生效
     * @param removeImgIds 要删除的 goods_image.id 列表（逗号分隔，可为 null）
     */

    Result<?> updateGoods(Integer userId, Goods goods, MultipartFile[] files, String removeImgIds);



    // 更新商品状态为已售出 (1)

//接收keywords,和pageNum pageSize,返回带枫叶数据的Map
Result<?> searchGoodsList(String keywords, Integer pageNum, Integer pageSize);

}
