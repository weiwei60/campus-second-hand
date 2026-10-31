package com.it.demo6.common;

import com.it.demo6.entity.User;
import lombok.Data;

import java.util.List;
import java.util.Map;
import java.util.Objects;

@Data
public class Result<T> {
    private Integer code; // 状态码
    private String msg;
    private T data;// 提示信息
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
    //管理员查询所有用户信息
    public static <T> Result<T> selectSuccess(T data){
        Result<T> r = new Result<>();
        r.code=200;
        r.msg="查询成功";
        r.data=data;
        return r;

    }
    //插入商品信息
    public static <T> Result<T> insertSuccess(){
        Result<T> r = new Result<>();
        r.code=200;
        r.msg="发布成功！";
        return r;
    }
    public static <T> Result<T> success(String newAvatarUrl){
        Result<T> r = new Result<>();
        r.code=200;
        r.newAvatarUrl=newAvatarUrl;
        r.msg="上传成功！";
        return r;
    }




}

