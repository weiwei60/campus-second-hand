package com.it.demo6.service.Impl;

import com.it.demo6.common.Result;
import com.it.demo6.entity.Goods;
import com.it.demo6.entity.GoodsImage;
import com.it.demo6.mapper.GoodsImageMapper;
import com.it.demo6.mapper.GoodsMapper;
import com.it.demo6.service.GoodsService;
import lombok.extern.slf4j.Slf4j;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.text.SimpleDateFormat;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;

import java.util.concurrent.TimeUnit;

@Slf4j
@Service
public class GoodsServiceImpl implements GoodsService {

    /** 商品详情缓存 Key 前缀，统一为 cache:goods:detail:{商品ID} */
    private static final String GOODS_CACHE_KEY_PREFIX = "cache:goods:detail:";
    /** 空值占位缓存的过期时间：防缓存穿透，1 分钟后自动过期 */
    private static final Duration NULL_VALUE_CACHE_TTL = Duration.ofMinutes(1);
    /** 商品详情缓存基础过期时间（分钟），实际 TTL 再叠加 1~5 分钟随机值 */
    private static final long GOODS_CACHE_BASE_MINUTES = 30;
    /** 商品没有图片记录时展示的默认图，对应 /upload/** 静态资源映射 */
    private static final String DEFAULT_IMAGE = "/upload/img.png";
    /** 商品图片访问前缀，必须与 WebMvcConfig 的 /goodsUpload/** 映射保持一致 */
    private static final String GOODS_UPLOAD_URL_PREFIX = "/goodsUpload/";

    @Autowired
    GoodsMapper goodsMapper;
    @Autowired
    GoodsImageMapper goodsImageMapper;
    @Autowired
    StringRedisTemplate stringRedisTemplate;
    @Autowired
    ObjectMapper objectMapper;
    @Autowired
    RedissonClient redissonClient;

    /** 商品图片保存目录，与 WebMvcConfig 的资源映射同源 */
    @Value("${file.goods-upload-dir}")
    private String goodsUploadDir;

/* ==================== 商品查询 ==================== */
//返回发现页的图片列表
    /**
     * 发现页：全站商品列表
     * 关键逻辑：先查商品，再逐个商品查图片集合回填到 Goods.imageList
     */
    @Override  //分页查询 获取到所有商品信息
    public Result<?> getAllGoods(Integer pageNum,Integer pageSize) {
        int offset = (pageNum-1)*pageSize;
        String cacheKey = "cache:goods:list:page:"+pageNum+"size:"+pageSize;
        String cachedJson = stringRedisTemplate.opsForValue().get(cacheKey);
        if (pageNum==1){
            //先设置key 第一次查 redis 里一定为空  下一次redis 缓存里就不为空 通过key get 然后反序列化return 出去

            if (cachedJson!=null){
               try{
                   List<Goods> cachedList =objectMapper.readValue(cachedJson,new tools.jackson.core.type.TypeReference<List<Goods>>() {});
                   return Result.selectSuccess(cachedList);
               } catch (Exception e) {
                   // 缓存脏数据（类型不匹配/实体变更）：清掉后回源查库重建，不能直接 500
                   log.warn("商品列表缓存反序列化失败，回源数据库重建，key={}", cacheKey, e);
                   stringRedisTemplate.delete(cacheKey);
               }
            }
        }
        String lockKey = cacheKey+":lock";
        RLock lock = redissonClient.getLock(lockKey);
        try{
            boolean isLock = lock.tryLock(3,10,TimeUnit.SECONDS);
            if(isLock){
                String DoubleCheckJson = stringRedisTemplate.opsForValue().get(cacheKey);
                if (DoubleCheckJson!=null){
                    List<Goods> cachedList =objectMapper.readValue(cachedJson,new tools.jackson.core.type.TypeReference<List<Goods>>() {});
                    return Result.selectSuccess(cachedList);
                }
                List<Goods> list = goodsMapper.selectByPage(offset,pageSize);
                fillImages(list);
                String jsonStr = objectMapper.writeValueAsString(list);
                if (jsonStr!=null){

                        long expireTime = 30+new java.util.Random().nextInt(5);
                        //从数据库查到了 再存到cacheKey 里面
                        stringRedisTemplate.opsForValue().set(cacheKey, jsonStr, expireTime, TimeUnit.MINUTES);
                    return Result.selectSuccess(list);
                }


            }else {
                String finalCheckJson = stringRedisTemplate.opsForValue().get(cacheKey);
                if (finalCheckJson!=null){
                    List<Goods> cachedList =objectMapper.readValue(cachedJson,new tools.jackson.core.type.TypeReference<List<Goods>>() {});
                    return Result.selectSuccess(cachedList);
                }
                return Result.error("系统繁忙，请稍后重试");
            }
        }catch(Exception e){

        }finally {
            if (lock.isLocked()&&lock.isHeldByCurrentThread()){
                lock.unlock();
            }
        }


       return null;
    }

    /**
     * 个人中心“我的发布”：只查当前登录用户的商品
     */
    @Override
    public Result<?> getMyGoods(Integer userId) {
        if (userId == null) {
            return Result.error("未登录，无法查看我的发布");
        }
        List<Goods> list = goodsMapper.selectByUserId(userId);
        fillImages(list);
        return Result.selectSuccess(list);
    }

    /**
     * 商品详情：Cache-Aside 模式
     * 读路径：先查 Redis，命中直接返回；未命中查 MySQL，存在则回填缓存，不存在则写空值占位
     */
    @Override
    //商品id 用来查基本信息  又作为image的外键 查商品的图片 id 从前端传过来
    public Result<?> getGoodsDetail(Integer id) {
        if (id == null) {
            return Result.error("商品 ID 不能为空");
        }
        String cacheKey = GOODS_CACHE_KEY_PREFIX + id;

        // 1. 先查 Redis：命中就返回，避免打到 MySQL
        String cachedJson = null;
        try {
            cachedJson = stringRedisTemplate.opsForValue().get(cacheKey);
        } catch (Exception e) {
            // Redis 故障时降级为直接查库，保证详情页仍然可用
            log.warn("读取商品详情缓存失败，降级查询数据库，key={}", cacheKey, e);
        }

        if (cachedJson != null) {
            // 缓存的空字符串是“防穿透占位符”，说明数据库里确认没有该商品，直接返回
            if (cachedJson.isEmpty()) {
                return Result.error("商品不存在或已下架");
            }
            try {
                // 缓存值是 Goods 的 JSON 字符串，反序列化后直接返回
                return Result.selectSuccess(objectMapper.readValue(cachedJson, Goods.class));
            } catch (Exception e) {
                // 缓存脏数据（例如实体结构变更导致反序列化失败）：忽略它，继续回源 MySQL 重建缓存
                log.warn("商品详情缓存反序列化失败，回源数据库重建，key={}", cacheKey, e);
            }
        }

        // 2. 未命中缓存：回源查询 MySQL
        Goods goods = goodsMapper.selectById(id);
        if (goods == null) {
            // 3. 防缓存穿透：数据库也为空时写入空字符串，1 分钟后自动过期
            try {
                stringRedisTemplate.opsForValue().set(cacheKey, "", NULL_VALUE_CACHE_TTL);
            } catch (Exception e) {
                log.warn("写入商品空值缓存失败，key={}", cacheKey, e);
            }
            return Result.error("商品不存在或已下架");
        }

        List<GoodsImage> images = goodsImageMapper.selectByGoodsId(id);
        // 老商品可能没有图片记录，补一张默认图，保证轮播至少有一张
        if (images == null || images.isEmpty()) {
            GoodsImage defaultImage = new GoodsImage();
            defaultImage.setGoodsId(id);
            defaultImage.setImageUrl(DEFAULT_IMAGE);
            images = new ArrayList<>();
            images.add(defaultImage);
        }
        goods.setImageList(images);

        // 4. 回填缓存：30 分钟 + 随机 1~5 分钟，随机 TTL 可打散过期时间，避免大量 Key 同时失效引发雪崩
        try {
            long ttlMinutes = GOODS_CACHE_BASE_MINUTES + ThreadLocalRandom.current().nextInt(1, 6);
            stringRedisTemplate.opsForValue().set(cacheKey, objectMapper.writeValueAsString(goods),
                    Duration.ofMinutes(ttlMinutes));
        } catch (Exception e) {
            log.warn("写入商品详情缓存失败，key={}", cacheKey, e);
        }
        return Result.selectSuccess(goods);
    }



    /**
     * 给商品列表逐个回填图片集合（goods_image 按商品 ID 单独查，避免联表产生重复商品行）
     */
    //目的得到goods 的Id  查到改id 的图片列表，然后回填到Goods的imageList 属性
    private void fillImages(List<Goods> list) {
        if (list == null || list.isEmpty()) {
            return;
        }
        for (Goods goods : list) {//按商品id 查
            List<GoodsImage> images = goodsImageMapper.selectByGoodsId(goods.getId());
            goods.setImageList(images == null ? new ArrayList<>() : images);
        }
    }
    /* ==================== 商品发布 / 编辑 / 搜索 ==================== */

    /**
     * 发布商品：先落库拿到自增 id，再把每张图片存盘并写入 goods_image
     */
    @Override
    public Result<?> insertGoods(Goods goods, Integer userId, MultipartFile[] files) {
        if (userId == null) {
            return Result.error("未登录，无法发布商品");
        }
        if (goods == null || goods.getName() == null || goods.getName().isBlank()) {
            return Result.error("商品名称不能为空");
        }
        if (goods.getPrice() == null || goods.getPrice().signum() < 0) {
            return Result.error("请填写正确的商品价格");
        }
        if (goods.getStock() == null || goods.getStock() < 1) {
            goods.setStock(1);
        }
        // 发布人和状态不接受前端传入，统一由后端赋值
        goods.setUserId(userId);
        goods.setStatus(0);
        goods.setCreateTime(new SimpleDateFormat("yyyy年M月d日 HH:mm:ss").format(new Date()));

        goodsMapper.insertGoods(goods);

        // 商品 id 由 useGeneratedKeys 回填，图片按顺序入库，第一张即封面
        if (files != null) {
            for (MultipartFile file : files) {
                if (file == null || file.isEmpty()) {
                    continue;
                }
                GoodsImage image = new GoodsImage();
                image.setGoodsId(goods.getId());
                image.setImageUrl(saveFile(file));
                goodsMapper.insertImg(image);
            }
        }
        return Result.insertSuccess(goods);
    }

    /**
     * 编辑商品：只有发布人能改，文字信息 / 删图 / 追加新图各自按需生效
     */
    @Override
    public Result<?> updateGoods(Integer userId, Goods goods, MultipartFile[] files, String removeImgIds) {
        if (userId == null) {
            return Result.error("未登录，无法编辑商品");
        }
        if (goods == null || goods.getId() == null) {
            return Result.error("商品 ID 不能为空");
        }
        Goods old = goodsMapper.selectById(goods.getId());
        if (old == null) {
            return Result.error("商品不存在或已下架");
        }
        if (!userId.equals(old.getUserId())) {
            return Result.error("只能修改自己发布的商品");
        }
        if (goods.getPrice() != null && goods.getPrice().signum() < 0) {
            return Result.error("请填写正确的商品价格");
        }

        goodsMapper.updateGoods(goods);

        // 1. 删除被标记的旧图（goods_id 与 id 双重限定，防止越权删除别人的图）
        if (removeImgIds != null && !removeImgIds.isBlank()) {
            List<Integer> ids = new ArrayList<>();
            try {
                for (String s : removeImgIds.split(",")) {
                    if (!s.isBlank()) {
                        ids.add(Integer.valueOf(s.trim()));
                    }
                }
            } catch (NumberFormatException e) {
                return Result.error("图片参数格式有误");
            }
            if (!ids.isEmpty()) {
                goodsImageMapper.deleteByIds(goods.getId(), ids);
            }
        }

        // 2. 追加新图
        if (files != null) {
            for (MultipartFile file : files) {
                if (file == null || file.isEmpty()) {
                    continue;
                }
                GoodsImage image = new GoodsImage();
                image.setGoodsId(goods.getId());
                image.setImageUrl(saveFile(file));
                goodsMapper.insertImg(image);
            }
        }

        // 3. 删掉详情缓存，否则详情页重新加载拿到的还是旧数据
        try {
            stringRedisTemplate.delete(GOODS_CACHE_KEY_PREFIX + goods.getId());
        } catch (Exception e) {
            log.warn("删除商品详情缓存失败，key={}", GOODS_CACHE_KEY_PREFIX + goods.getId(), e);
        }
        return Result.defaultSuccess("修改成功");
    }

    /**
     * 关键字模糊搜索：商品名或描述命中即可，返回当页数据 + 总条数
     */
    @Override
    public Result<?> searchGoodsList(String keywords, Integer pageNum, Integer pageSize) {
        String keyword = keywords == null ? "" : keywords.trim();
        if (pageNum == null || pageNum < 1) {
            pageNum = 1;
        }
        if (pageSize == null || pageSize < 1) {
            pageSize = 30;
        }
        int offset = (pageNum - 1) * pageSize;

        // 搜索缓存的 Key 必须带上 keyword，并且不能和 getAllGoods 的列表缓存共用：
        // 列表缓存里存的是数组、搜索缓存里存的是 {list,total}，共用 Key 会互相污染导致反序列化失败
        String cacheKey = "cache:goods:search:page:" + pageNum + ":size:" + pageSize + ":keyword:" + keyword;
        String cachedJson = stringRedisTemplate.opsForValue().get(cacheKey);
        if (cachedJson != null) {
        // 1. 先查 Redis：缓存脏数据或 Redis 故障都不能影响接口返回，直接降级查库
        try {
                Map<String, Object> goodsMap = objectMapper.readValue(cachedJson,
                        new tools.jackson.core.type.TypeReference<>() {
                        });
                return Result.selectSuccess(goodsMap);
            }
        catch (Exception e) {
            log.warn("读取商品搜索缓存失败，回源数据库，key={}", cacheKey, e);
        }}

        // 2. 回源查库




        List<Goods> list = goodsMapper.searchGoods(keyword, offset, pageSize);
        fillImages(list);

        Map<String, Object> data = new HashMap<>();
        data.put("list", list);
        data.put("total", goodsMapper.countSearchGoods(keyword));

        // 3. 回填缓存：30 分钟 + 随机 1~5 分钟，防雪崩
        try {
            long ttlMinutes = GOODS_CACHE_BASE_MINUTES + ThreadLocalRandom.current().nextInt(1, 6);
            stringRedisTemplate.opsForValue().set(cacheKey, objectMapper.writeValueAsString(data),
                    Duration.ofMinutes(ttlMinutes));
        } catch (Exception e) {
            log.warn("写入商品搜索缓存失败，key={}", cacheKey, e);
        }

        return Result.selectSuccess(data);
    }

//保存商品图片
private String saveFile(MultipartFile file){
        try{
            String originalFileName = file.getOriginalFilename();
            String newFileName = UUID.randomUUID().toString()+"_"+originalFileName;
            //换成真实物理路径（目录在 application.yml 中配置，与静态资源映射保持同一来源）
            java.io.File destFile = new java.io.File(goodsUploadDir+newFileName);
            if(!destFile.getParentFile().exists()){
                destFile.getParentFile().mkdirs();

            }
            file.transferTo(destFile);
            // 前缀必须与 WebMvcConfig 的 /goodsUpload/** 映射、JwtInterceptor 放行前缀一致
            return GOODS_UPLOAD_URL_PREFIX+newFileName;

        } catch (IOException e) {
            throw new RuntimeException("图片上传失败");
        }

}


}
