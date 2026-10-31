const publish = document.getElementById('open-modal-btn')
const modal = document.getElementById('goods-modal');
publish.addEventListener('click', () => {
    modal.style.display = 'flex'; // 显示遮罩层，CSS的flex会让它居中
});
