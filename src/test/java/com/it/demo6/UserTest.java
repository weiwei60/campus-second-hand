package com.it.demo6;

import com.it.demo6.entity.User;
import com.it.demo6.mapper.AdminMapper;
import com.it.demo6.mapper.UserMapper;
import com.it.demo6.service.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.List;

@SpringBootTest // 这个注解会启动整个 Spring Boot 环境，连接数据库
public class UserTest {

    @Autowired
    private UserService userService; // 注入你的 Service

    @Autowired
    private AdminMapper adminMapper;   // 注入你的 Mapper

    // ==========================================
    // 测试 1：排查 TooManyResultsException 的元凶
    // ==========================================
    @Test
    public void testFindTwoUsers() {
        System.out.println("====== 开始测试：查库 ======");
        
        // 假设你 Postman 里登录填的 name 是 admin，phone 是 13345678900
        // 把这里换成你刚才报错时用的真实参数！
        String testName = "admin"; 
        String testPhone = "13345678900"; 

        // 调用你之前报错的那个方法（selectUserList 返回的是 List<User>，不能当单条 User 接收）
        try {
            List<User> list = adminMapper.selectUserList();
            System.out.println("查到的数据条数：" + (list == null ? 0 : list.size()));
        } catch (Exception e) {
            System.out.println("❌ 报错了！果然查出了多条数据！错误信息：" + e.getMessage());
        }

        System.out.println("====== 测试结束 ======");
    }


    // ==========================================
    // 测试 2：测试你的分页 List 接口
    // ==========================================
    /*@Test
    public void testGetList() {
        System.out.println("====== 开始测试：获取用户列表 ======");
        
        // 调用你的 Service 层分页方法（假设你写的是 getUserListByPage(1, 5)）
        // 注意：如果你还没写分页方法，这里你可以直接调 userMapper.selectAllUsers()
        
        try {
            // 假设你想查第一页，每页 10 条
            // Map<String, Object> result = userService.getUserListByPage(1, 10); 
            // List<User> list = (List<User>) result.get("list");
            
            // 如果你暂时没写分页，直接查全表：
            List<User> list = userMapper.selectAllUsers(); // 假设你写过这个方法

            if (list != null && !list.isEmpty()) {
                System.out.println("✅ 成功查到数据，总条数：" + list.size());
                System.out.println("------ 详细数据如下 ------");
                for (User user : list) {
                    // 打印出每一个用户的详细信息
                    System.out.println("ID: " + user.getId() + 
                                       " | 姓名: " + user.getName() + 
                                       " | 手机号: " + user.getPhone() + 
                                       " | 角色: " + user.getRole());
                }
            } else {
                System.out.println("⚠️ 数据库里没数据，或者查询失败。");
            }
        } catch (Exception e) {
            e.printStackTrace();
            System.out.println("❌ 查询列表报错了：" + e.getMessage());
        }
        
        System.out.println("====== 测试结束 ======");
    }*/
}