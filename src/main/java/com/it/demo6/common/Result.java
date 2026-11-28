package com.it.demo6.common;

import lombok.Data;

@Data
public class Result<T> {
    private static Object r;
    private Integer code; // 状态码
    private String msg; // 提示信息
    private T data; // 具体数据，类型由调用方决定
    private String newAvatarUrl;

//    private T data;
//    private User user;
//    private Map<?,?> data;
//    private String name;// 具体数据

    // 成功静态方法
    //登录成功返回结果方法
    public static <T> Result<T> loginSuccess(String msg,T data) {
        Result<T> r = new Result<>();
        r.code = 200;
        r.data=data;
        r.msg=msg;
        return r;
    }
    //注册成功返回结果方法
    public static <T> Result<T> signSuccess(String msg) {
        Result<T> r = new Result<>();
        r.code = 200;
        r.msg = msg;
        return r;
    }

    // 登录或注册失败失败静态方法
    public static <T> Result<T> error(String msg) {
        Result<T> r = new Result<>();
        r.code = 400;
        r.msg = msg;
        return r;
    }
    //查询成功（管理端用户列表、商品列表、商品详情共用）
    public static <T> Result<T> selectSuccess(T data){
        Result<T> r = new Result<>();
        r.code=200;
        r.msg="查询成功";
        r.data=data;
        return r;
    }
    //插入商品信息
    public static <T> Result<T> insertSuccess(T goods){
        Result<T> r = new Result<>();
        r.code=200;
        r.data= goods;
        r.msg= "发布成功！";
        return r;
    }
    //头像上传成功：data 与 newAvatarUrl 同时返回，前端两种取值方式都能拿到路径
    //这里 data 固定是字符串路径，所以直接返回 Result<String>，不再声明多余的 <T>
    public static Result<String> success(String newAvatarUrl){
        Result<String> r = new Result<>();
        r.code=200;
        r.data=newAvatarUrl;
        r.newAvatarUrl=newAvatarUrl;
        r.msg="上传成功！";
        return r;
    }
    //通用成功，data 的类型跟随实参
    public static <T> Result<T> defaultSuccess(T data) {
        Result<T> r = new Result<>();
        r.code=200;
        r.msg="操作成功！";
        r.data=data;
        return r;
    }
    public static <T> Result<T> test(T data){
        Result<T> r = new Result<>();
        r.data=data;
        return r;
    }

}

