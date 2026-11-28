package com.it.demo6.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.Data;
@Data
public class PasswordDTO {
    @JsonIgnore
    private String newPassword;
    @JsonIgnore
     private String oldPassword;

}
