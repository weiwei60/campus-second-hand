// 全局基础 URL
const BASE_URL = 'http://localhost:8088';

// 页面加载完成时执行
window.onload = function () {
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
};

// 统一处理 401：Token 过期或被伪造
function handleUnauthorized() {
    alert("登录已过期，请重新登录");
    localStorage.removeItem("token");
    window.location.href = "../login/login.html";
}

// 核心功能：请求用户列表接口
function loadUserList() {
    const token = localStorage.getItem("token"); // 每次请求必须带 Token

    fetch(`${BASE_URL}/admin/list`, {
        method: 'GET',
        headers: {
            'Authorization': token // 放在请求头里，给你的拦截器校验
        }
    })
        .then(response => {
            if (response.status === 401) {
                handleUnauthorized();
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
        tbody.innerHTML = "<tr><td colspan='6' style='text-align: center;'>暂无数据</td></tr>";
        return;
    }

    // 遍历数组，拼接 HTML
    userList.forEach((user) => {
        const tr = document.createElement("tr");

        // 状态列：1 正常 / 0 已禁用 / 其他 未知
        let statusHtml;
        if (user.status === 1) {
            statusHtml = '<span class="status-badge enabled">正常</span>';
        } else if (user.status === 0) {
            statusHtml = '<span class="status-badge disabled">已禁用</span>';
        } else {
            statusHtml = '<span class="status-badge unknown">未知</span>';
        }

        // 根据当前状态显示相反的操作按钮
        const toggleBtn = user.status === 1
            ? `<button class="op-btn disable" onclick="updateStatus(${user.id}, 0)">禁用</button>`
            : `<button class="op-btn enable" onclick="updateStatus(${user.id}, 1)">启用</button>`;

        tr.innerHTML = `
            <td>${user.id || "无"}</td>
            <td>${user.name || "无"}</td>
            <td>${user.phone || "无"}</td>
            <td>${user.setTime || "无"}</td>
            <td>${statusHtml}</td>
            <td>
                ${toggleBtn}
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// 刷新列表按钮
document.getElementById("loadUserList").addEventListener("click", function () {
    loadUserList();
});

// 退出登录按钮
document.getElementById("logout-btn").addEventListener("click", function () {
    if (confirm("确定要退出登录吗？")) {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        localStorage.removeItem("userName");
        localStorage.removeItem("phone");
        window.location.href = "../login/login.html";
    }
});

// 修改用户状态：status 1 启用 / 0 禁用
function updateStatus(userId, status) {
    const action = status === 1 ? "启用" : "禁用";
    if (!confirm(`确定要${action}该用户吗？`)) return;

    const token = localStorage.getItem("token");
    fetch(`${BASE_URL}/admin/status/${userId}?status=${status}`, {
        method: 'PUT',
        headers: {
            'Authorization': token
        }
    })
        .then(response => {
            if (response.status === 401) {
                handleUnauthorized();
                throw new Error("未授权");
            }
            return response.json();
        })
        .then(data => {
            if (data.code === 200) {
                alert(`${action}成功`);
                loadUserList(); // 刷新列表，展示最新状态
            } else {
                alert(`${action}失败：` + data.msg);
            }
        })
        .catch(err => {
            console.error("请求异常", err);
        });
}
