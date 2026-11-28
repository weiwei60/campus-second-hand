package com.it.demo6.controller;

import com.it.demo6.common.Result;
import com.it.demo6.entity.Goods;
import com.it.demo6.service.GoodsService;
import com.it.demo6.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@CrossOrigin
@RequestMapping("/goods")
public class GoodsController {

    @Autowired
    GoodsService goodsService;

    /*
      发布商品（支持多图上传）
     */
    @PostMapping("/insertGoods")
    public Result<?> insertGoods(Goods goods, @RequestAttribute("currentUserId")Integer userId,@RequestParam(value = "files",required = false) MultipartFile[] files){

       return goodsService.insertGoods(goods,userId,files);

    }

    /**
     * 发现页：全站商品列表（不需要登录也能浏览）
     * 返回每条商品都带有 imageList，前端取第一张作封面
     */
    @GetMapping("/list")
    public Result<?> list(@RequestParam(defaultValue = "1")Integer pageNum,@RequestParam(defaultValue = "30") Integer pageSize) {
        return goodsService.getAllGoods(pageNum,pageSize);
    }

    /**
     * 个人中心：我的发布
     * currentUserId 由 JwtInterceptor 解析 Token 后写入 request 域
     */
    @GetMapping("/myList")
    public Result<?> myList(@RequestAttribute("currentUserId") Integer currentUserId) {
        return goodsService.getMyGoods(currentUserId);
    }

    /**
     * 商品详情页：/goods/detail?id=xxx
     * 返回商品字段 + imageList，供前端 Swiper 轮播使用
     */
    @GetMapping("/detail")
    public Result<?> detail(@RequestParam("id") Integer id) {
        return goodsService.getGoodsDetail(id);
    }


    /**
     * 编辑商品：只有发布人能改自己发布的商品
     * files 为追加的新图，removeImgIds 为要删除的 goods_image.id 列表（逗号分隔）
     */
    @PostMapping("/updateGoods")
    public Result<?> updateGoods(Goods goods, @RequestAttribute("currentUserId") Integer userId,
                                 @RequestParam(value = "files", required = false) MultipartFile[] files,
                                 @RequestParam(value = "removeImgIds", required = false) String removeImgIds) {
        return goodsService.updateGoods(userId, goods, files, removeImgIds);
    }
    @GetMapping("/search")
    public Result<?> search(@RequestParam(required = false) String keyword,@RequestParam(defaultValue = "1")Integer pageNum,@RequestParam(defaultValue = "10") Integer pageSize){
        if (keyword == null) keyword="";
        return goodsService.searchGoodsList(keyword, pageNum, pageSize);
    }



}
