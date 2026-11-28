package com.it.demo6.mapper;

import com.it.demo6.entity.Address;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface AddressMapper {
    /**
     * 新增收货地址，参数统一由 Address 实体接收
     * userId 由 Service 层写入 address 实体，插入成功后主键会回填到 address.id（对应 XML 的 useGeneratedKeys）
     */
    void insertAddress(Address address);


}
