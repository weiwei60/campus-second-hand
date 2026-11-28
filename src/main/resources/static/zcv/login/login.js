// 基础 URL（后端 application.yml 中 server.port = 8088，端口变化只需要改这一处）
const BASE_URL = 'http://localhost:8088';
// 默认头像：后端 upload 目录下的 img.png（静态资源映射 /upload/**）
const DEFAULT_AVATAR = '/upload/img.png';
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

    // 注册头像恢复默认预览
    const avatarPreview = document.getElementById('reg-avatar-preview');
    const avatarFileInput = document.getElementById('reg-avatar-file');
    if (avatarPreview) avatarPreview.src = DEFAULT_AVATAR;
    if (avatarFileInput) avatarFileInput.value = '';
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
                const user = data.data || {};
                localStorage.setItem("token", user.token || '');
                localStorage.setItem("userName", user.userName || '');
                const role = user.role || 'user';
                localStorage.setItem("role", role);
                // 统一保存用户信息（含头像）：“我的”页与顶栏都从这里读取，刷新后头像不丢
                localStorage.setItem("userInfo", JSON.stringify({
                    id: user.id,
                    name: user.userName,
                    phone: user.phone,
                    role: role,
                    avatar: user.avatar || '/upload/img.png'
                }));
                if (user.avatar) {
                    localStorage.setItem("userAvatar", user.avatar);
                }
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
    const name = document.getElementById('reg-name').value.trim();
    const password = document.getElementById('reg-password').value;
    const phone = document.getElementById('reg-phone').value.trim();

    // 注册头像可选：选了就随表单一起提交，没选则后端赋默认头像
    const fileInput = document.getElementById('reg-avatar-file');
    const avatarFile = fileInput && fileInput.files ? fileInput.files[0] : null;

    // 必须用 FormData 提交（multipart/form-data），才能同时携带文本字段和图片文件
    const formData = new FormData();
    formData.append('name', name);
    formData.append('password', password);
    formData.append('phone', phone);
    if (avatarFile) {
        formData.append('file', avatarFile);
    }

    fetch(`${BASE_URL}/user/register`, {
        method: 'POST',
        // 不要手动设置 Content-Type，浏览器会自动生成 multipart 边界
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

// --- 4. 注册头像：点击预览图选择图片，FileReader 本地即时预览 ---
(function bindRegisterAvatar() {
    const preview = document.getElementById('reg-avatar-preview');
    const fileInput = document.getElementById('reg-avatar-file');
    if (!preview || !fileInput) return;

    preview.addEventListener('click', function () {
        fileInput.click();
    });

    fileInput.addEventListener('change', function () {
        const file = fileInput.files && fileInput.files[0];
        if (!file) {
            preview.src = DEFAULT_AVATAR;
            return;
        }

        // 类型校验：必须是图片
        if (!file.type || file.type.indexOf('image/') !== 0) {
            showMessage('请选择图片文件（JPG、PNG、GIF 等）');
            fileInput.value = '';
            preview.src = DEFAULT_AVATAR;
            return;
        }

        // 大小校验：与后端 application.yml 的 10MB 限制保持一致
        if (file.size > 20 * 1024 * 1024) {
            showMessage('图片太大了，请上传小于 20MB 的图片！');
            fileInput.value = '';
            preview.src = DEFAULT_AVATAR;
            return;
        }

        // FileReader 读取本地文件，img 即时预览
        const reader = new FileReader();
        reader.onload = function (event) {
            preview.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });
})();