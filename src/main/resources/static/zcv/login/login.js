// 基础 URL (如果你的后端端口不是 8080，请修改这里)
const BASE_URL = 'http://localhost:8088';
window.addEventListener('pageshow', function (event) {
    // 当页面从浏览器的“快照缓存”中恢复时，强制清空输入框
    const nameInput = document.getElementById('login-name');
    const pwdInput = document.getElementById('login-password');
    const phoneInput = document.getElementById('login-phone'); // 如果有手机号

    if (nameInput) nameInput.value = '';
    if (pwdInput) pwdInput.value = '';
    if (phoneInput) phoneInput.value = '';

    // 如果你页面上有之前留下的错误提示，也顺便隐藏掉
    const msgBox = document.getElementById('message');
    if (msgBox) msgBox.style.display = 'none';
});

// --- 1. 切换登录/注册面板 ---
function switchTab(type) {
    // 隐藏提示信息
    document.getElementById('message').style.display = 'none';

    const loginBtn = document.getElementById('tab-login');
    const regBtn = document.getElementById('tab-register');
    const loginForm = document.getElementById('login-form');
    const regForm = document.getElementById('register-form');

    if (type === 'login') {
        loginBtn.classList.add('active');
        regBtn.classList.remove('active');
        loginForm.style.display = 'block';
        regForm.style.display = 'none';
    } else {
        regBtn.classList.add('active');
        loginBtn.classList.remove('active');
        loginForm.style.display = 'none';
        regForm.style.display = 'block';
    }
}

// 辅助函数：显示提示信息
function showMessage(text, isError = true) {
    const msgBox = document.getElementById('message');
    msgBox.innerText = text;
    msgBox.style.color = isError ? 'red' : 'green';
    msgBox.style.display = 'block';
}

// --- 2. 登录逻辑 ---
function doLogin() {
    const name = document.getElementById('login-name').value;
    const password = document.getElementById('login-password').value;
    const phone = document.getElementById('login-phone').value;



    // 组装表单数据
    const formData = new URLSearchParams();
    formData.append('name', name);
    formData.append('password', password);
    formData.append('phone', phone);

    // 发送请求
    fetch(`${BASE_URL}/user/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
    })
        .then(response => response.json()) // 解析后端传来的 JSON
        .then(data => { // 这里的 data 就是后端的 Result 对象
            if (data.code === 200) {
                localStorage.setItem("token",data.data.token)
                localStorage.setItem("userName",data.data.userName);
                const role = data.data.role;
                localStorage.setItem("role",role);
                // 成功！
                showMessage("登录成功！正在跳转...", false);

                // 如果后端返回了 Token 或用户信息，可以存在 localStorage
                // localStorage.setItem("token", data.data.token);

                setTimeout(() => {

                     if(role==="admin"){
                         window.location.href = "../index/index.html";
                     }else{
                         // 普通用户进入单页主框架，默认展示“发现”
                         window.location.href = "../main.html#discover";
                     }
                    // 跳转到首页
                }, 1000);
            } else {
                // 失败，显示后端的报错信息
                showMessage(data.msg || data.data || "登录失败");
            }
        })
        .catch(err => {
            console.error(err);
            showMessage("网络异常，请稍后再试");
        });
}

// --- 3. 注册逻辑 ---
function doRegister() {
    const name = document.getElementById('reg-name').value;
    const password = document.getElementById('reg-password').value;
    const phone = document.getElementById('reg-phone').value;



    // 简单的前端正则校验手机号（减少后端压力）


    const formData = new URLSearchParams();
    formData.append('name', name);
    formData.append('password', password);
    formData.append('phone', phone);

    fetch(`${BASE_URL}/user/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
    })
        .then(response => response.json())
        .then(data => {
            if (data.code === 200) {
                showMessage("注册成功！正在跳转到登录页", false);


                // 注册成功，自动切回登录页面并填入名字
                // setTimeout(() => {
                //     switchTab('login');
                //     document.getElementById('login-name').value = name;
                // }, 1000);
                setTimeout(() => {
                    window.location.href = "../login/login.html"; // 跳转到首页
                }, 1000);
            } else {
                showMessage(data.msg || data.data || "注册失败");
            }
        })
        .catch(err => {
            console.error(err);
            showMessage("网络异常，请稍后再试");
        });
}