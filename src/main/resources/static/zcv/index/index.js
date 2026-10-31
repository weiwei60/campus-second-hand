// 全局基础 URL
const BASE_URL = 'http://localhost:8088';

// 页面加载完成时执行
window.onload = function() {
    // 1. 检查是否有 Token
    const token = localStorage.getItem("token");
    if (!token) {
        alert("您还未登录，请先登录！");
        window.location.href = "../login/login.html"; // 踢回登录页
        return;
    }

    // 2. 从 localStorage 里获取登录时存下的用户名展示出来
    const userName = localStorage.getItem("userName");
    if (userName) {
        document.getElementById("welcome-name").innerText = userName;
    }



    // 3. 加载用户列表
    loadUserList();

    // 4. 绑定退出登录按钮事件
    document.getElementById("logout-btn").onclick = function() {
        // 清除本地存储
        localStorage.removeItem("token");
        localStorage.removeItem("userName");
        alert("已安全退出");
        window.location.href = "../login/login.html";
    };
}

// 核心功能：请求用户列表接口
window.onload = function loadUserList() {
    const token = localStorage.getItem("token"); // 每次请求必须带 Token

    // 这里假设你后端写了一个 GET /user/list 接口
    fetch(`${BASE_URL}/admin/list`, {
        method: 'GET',
        headers: {
            'Authorization': token // 放在请求头里，给你的拦截器校验
        }
    })
        .then(response => {
            if (response.status === 401) {
                // Token 过期或被伪造
                alert("登录已过期，请重新登录");
                localStorage.removeItem("token");
                window.location.href = "login.html";
                throw new Error("未授权");
            }
            return response.json();
        })
        .then(data => {
            if (data.code === 200) {
                // 渲染表格
                renderTable(data.data);
            } else {
                alert("获取列表失败：" + data.msg);
            }
        })
        .catch(err => {
            console.error("请求异常", err);
        });
}

// 辅助功能：把数据渲染到表格里
function renderTable(userList) {
    const tbody = document.getElementById("table-body");
    tbody.innerHTML = ""; // 清空原有内容

    if (!userList || userList.length === 0) {
        tbody.innerHTML = "<tr><td colspan='4' style='text-align: center;'>暂无数据</td></tr>";
        return;
    }

    // 遍历数组，拼接 HTML
    userList.forEach((user) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${user.id || "无"}</td>
            <td>${user.name|| "无"}</td>
            <td>${user.phone|| "无"}</td>
            <td>${user.setTime|| "无"}</td>
            <td>
                <button style="color:red; border:none; background:none; cursor:pointer;" onclick="deleteUser(${user.id})">删除</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

document.getElementById("loadUserList").addEventListener("click",function (){
    loadUserList()
})

document.getElementById("logout-btn").addEventListener("click",function (){
   if(confirm(("确定要退出登录吗？"))){
       localStorage.removeItem("token")
       localStorage.removeItem("role")
       localStorage.removeItem("userName")
       localStorage.removeItem(("phone"))
       window.location.href="../login/login.html"

   }
})

