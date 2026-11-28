package com.it.demo6.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;
import org.apache.ibatis.annotations.Param;

@Data
public class User {
    private int id;
//    @NotBlank(message = "姓名不能为空")
//    @Size(min=1,max=4,message = "姓名太长，最多 4 个字")
    private String name;
//    @NotBlank(message = "手机号不能为空")
//    @Pattern(regexp = "^1[3-9]\\d{9}$",message = "手机格式不正确")

    private String phone;
//    @NotBlank(message = "")
//    @Pattern(regexp = "^[a-zA-Z0-9@%?]{8,}$",message = "密码只能包含字母、数字和 @%?，长度至少8位")
    @JsonIgnore
    private String password;
    private String setTime;
    private String role;
    private String avatar;
    @JsonIgnore
    private String oldPassword;
    private Integer status;

}
