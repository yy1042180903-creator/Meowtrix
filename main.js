// 全局变量
let uploadedImages = [];
let processedImages = [];
let isProcessing = false;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    createParticleBackground();
    setupScrollAnimations();
});

// 初始化应用
function initializeApp() {
    console.log('图片处理工具初始化...');
    
    // 显示版本信息
    const version = '1.0.0';
    console.log(`图片尺寸批量修改工具 v${version}`);
}

// 设置事件监听器
function setupEventListeners() {
    const fileInput = document.getElementById('fileInput');
    const uploadZone = document.getElementById('uploadZone');
    
    // 文件选择事件
    fileInput.addEventListener('change', handleFileSelect);
    
    // 拖拽事件
    uploadZone.addEventListener('dragover', handleDragOver);
    uploadZone.addEventListener('dragleave', handleDragLeave);
    uploadZone.addEventListener('drop', handleDrop);
    
    // 点击上传区域
    uploadZone.addEventListener('click', () => {
        fileInput.click();
    });
}

// 处理文件选择
function handleFileSelect(event) {
    const files = Array.from(event.target.files);
    processFiles(files);
}

// 处理拖拽悬停
function handleDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add('dragover');
}

// 处理拖拽离开
function handleDragLeave(event) {
    event.currentTarget.classList.remove('dragover');
}

// 处理文件拖拽
function handleDrop(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('dragover');
    
    const files = Array.from(event.dataTransfer.files);
    const imageFiles = files.filter(file => file.type.startsWith('image/'));
    
    if (imageFiles.length > 0) {
        processFiles(imageFiles);
    } else {
        showNotification('请上传图片文件', 'error');
    }
}

// 处理文件
function processFiles(files) {
    uploadedImages = [];
    
    files.forEach((file, index) => {
        const reader = new FileReader();
        reader.onload = function(e) {
            const img = new Image();
            img.onload = function() {
                uploadedImages.push({
                    id: Date.now() + index,
                    file: file,
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    src: e.target.result,
                    originalWidth: img.width,
                    originalHeight: img.height,
                    processed: false
                });
                
                if (uploadedImages.length === files.length) {
                    displayImages();
                    showProcessControls();
                }
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

// 显示图片列表
function displayImages() {
    const imageList = document.getElementById('imageList');
    imageList.innerHTML = '';
    imageList.style.display = 'grid';
    
    uploadedImages.forEach((imageData, index) => {
        const imageCard = createImageCard(imageData, index);
        imageList.appendChild(imageCard);
    });
    
    // 添加动画效果
    anime({
        targets: '.image-card',
        opacity: [0, 1],
        translateY: [30, 0],
        delay: anime.stagger(100),
        duration: 600,
        easing: 'easeOutQuad'
    });
}

// 创建图片卡片
function createImageCard(imageData, index) {
    const card = document.createElement('div');
    card.className = 'image-card p-4';
    card.innerHTML = `
        <div class="relative mb-4">
            <img src="${imageData.src}" alt="${imageData.name}" 
                 class="w-full h-48 object-cover rounded-lg">
            <div class="absolute top-2 right-2">
                <button onclick="removeImage(${index})" 
                        class="bg-red-500 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-red-600 transition-colors">
                    ×
                </button>
            </div>
        </div>
        <div class="text-sm text-gray-300">
            <p class="font-medium text-white mb-1">${imageData.name}</p>
            <p>原始尺寸: ${imageData.originalWidth} × ${imageData.originalHeight}</p>
            <p>文件大小: ${formatFileSize(imageData.size)}</p>
            <p class="mt-2">
                <span class="inline-block bg-blue-500 text-white px-2 py-1 rounded text-xs">
                    等待处理
                </span>
            </p>
        </div>
    `;
    return card;
}

// 移除图片
function removeImage(index) {
    uploadedImages.splice(index, 1);
    if (uploadedImages.length === 0) {
        document.getElementById('imageList').style.display = 'none';
        document.getElementById('processControls').style.display = 'none';
    } else {
        displayImages();
    }
}

// 显示处理控制
function showProcessControls() {
    const controls = document.getElementById('processControls');
    controls.style.display = 'block';
    
    anime({
        targets: controls,
        opacity: [0, 1],
        translateY: [30, 0],
        duration: 600,
        easing: 'easeOutQuad'
    });
}

// 处理图片
async function processImages() {
    if (isProcessing) return;
    
    isProcessing = true;
    processedImages = [];
    
    const quality = parseInt(document.getElementById('qualitySelect').value);
    const mode = document.getElementById('modeSelect').value;
    
    showProcessingOverlay();
    
    try {
        for (let i = 0; i < uploadedImages.length; i++) {
            updateProcessingProgress(i + 1, uploadedImages.length);
            
            const processedImage = await processSingleImage(uploadedImages[i], quality, mode);
            processedImages.push(processedImage);
            
            // 更新UI显示
            updateImageStatus(i, '处理完成');
            
            // 添加小延迟以显示进度
            await new Promise(resolve => setTimeout(resolve, 500));
        }
        
        hideProcessingOverlay();
        showResults();
        showNotification(`成功处理 ${processedImages.length} 张图片`, 'success');
        
    } catch (error) {
        console.error('处理图片时出错:', error);
        hideProcessingOverlay();
        showNotification('处理图片时出现错误', 'error');
    } finally {
        isProcessing = false;
    }
}

// 处理单张图片
function processSingleImage(imageData, quality, mode) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            // 设置输出尺寸
            const targetWidth = 412;
            const targetHeight = 230;
            
            canvas.width = targetWidth;
            canvas.height = targetHeight;
            
            // 计算缩放比例
            const scaleX = targetWidth / img.width;
            const scaleY = targetHeight / img.height;
            const scale = Math.max(scaleX, scaleY);
            
            // 计算绘制位置和尺寸
            const drawWidth = img.width * scale;
            const drawHeight = img.height * scale;
            
            let drawX = 0;
            let drawY = 0;
            
            if (mode === 'crop') {
                // 智能裁切模式 - 居中裁切
                if (scaleX > scaleY) {
                    // 宽度优先，裁切高度
                    drawY = -(drawHeight - targetHeight) / 2;
                } else {
                    // 高度优先，裁切宽度
                    drawX = -(drawWidth - targetWidth) / 2;
                }
            } else if (mode === 'fit') {
                // 适应模式 - 保持比例，可能有留白
                const fitScale = Math.min(scaleX, scaleY);
                const fitWidth = img.width * fitScale;
                const fitHeight = img.height * fitScale;
                drawX = (targetWidth - fitWidth) / 2;
                drawY = (targetHeight - fitHeight) / 2;
                drawWidth = fitWidth;
                drawHeight = fitHeight;
            }
            
            // 设置图片质量
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            
            // 绘制图片
            ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
            
            // 转换为JPG格式
            const processedSrc = canvas.toDataURL('image/jpeg', quality / 100);
            
            resolve({
                ...imageData,
                processedSrc: processedSrc,
                processedWidth: targetWidth,
                processedHeight: targetHeight,
                processedSize: processedSrc.length
            });
        };
        img.src = imageData.src;
    });
}

// 更新处理进度
function updateProcessingProgress(current, total) {
    const processingText = document.getElementById('processingText');
    processingText.textContent = `正在处理第 ${current} 张图片，共 ${total} 张`;
}

// 更新图片状态
function updateImageStatus(index, status) {
    const imageCards = document.querySelectorAll('.image-card');
    if (imageCards[index]) {
        const statusElement = imageCards[index].querySelector('span');
        statusElement.textContent = status;
        statusElement.className = 'inline-block bg-green-500 text-white px-2 py-1 rounded text-xs';
    }
}

// 显示处理结果
function showResults() {
    const imageList = document.getElementById('imageList');
    imageList.innerHTML = '';
    
    processedImages.forEach((imageData, index) => {
        const resultCard = createResultCard(imageData, index);
        imageList.appendChild(resultCard);
    });
    
    // 添加批量下载按钮
    const downloadAllButton = document.createElement('div');
    downloadAllButton.className = 'col-span-full text-center mt-8';
    downloadAllButton.innerHTML = `
        <button onclick="downloadAllImages()" class="btn-primary text-lg px-8 py-4 mr-4">
            批量下载所有图片
        </button>
        <button onclick="resetTool()" class="btn-secondary text-lg px-8 py-4">
            处理新图片
        </button>
    `;
    imageList.appendChild(downloadAllButton);
    
    // 动画效果
    anime({
        targets: '.image-card',
        opacity: [0, 1],
        scale: [0.8, 1],
        delay: anime.stagger(100),
        duration: 600,
        easing: 'easeOutBack'
    });
}

// 创建结果卡片
function createResultCard(imageData, index) {
    const card = document.createElement('div');
    card.className = 'image-card p-4';
    card.innerHTML = `
        <div class="relative mb-4">
            <img src="${imageData.processedSrc}" alt="${imageData.name}" 
                 class="w-full h-48 object-cover rounded-lg">
            <div class="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity rounded-lg">
                <button onclick="previewImage('${imageData.processedSrc}')" 
                        class="bg-blue-500 text-white px-4 py-2 rounded-lg mr-2 hover:bg-blue-600">
                    预览
                </button>
                <button onclick="downloadImage('${imageData.processedSrc}', '${imageData.name}')" 
                        class="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600">
                    下载
                </button>
            </div>
        </div>
        <div class="text-sm text-gray-300">
            <p class="font-medium text-white mb-1">${imageData.name}</p>
            <p>处理后尺寸: ${imageData.processedWidth} × ${imageData.processedHeight}</p>
            <p>压缩率: ${calculateCompressionRate(imageData)}%</p>
            <p class="mt-2">
                <span class="inline-block bg-green-500 text-white px-2 py-1 rounded text-xs">
                    处理完成
                </span>
            </p>
        </div>
    `;
    return card;
}

// 计算压缩率
function calculateCompressionRate(imageData) {
    const originalSize = imageData.size;
    const processedSize = imageData.processedSize * 0.75; // Base64 大约比原始数据大33%
    return Math.round((1 - processedSize / originalSize) * 100);
}

// 预览图片
function previewImage(src) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50';
    modal.innerHTML = `
        <div class="max-w-4xl max-h-full p-4">
            <img src="${src}" class="max-w-full max-h-full object-contain rounded-lg">
            <button onclick="this.parentElement.parentElement.remove()" 
                    class="absolute top-4 right-4 text-white text-2xl hover:text-gray-300">
                ×
            </button>
        </div>
    `;
    document.body.appendChild(modal);
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

// 下载单张图片
function downloadImage(src, filename) {
    const link = document.createElement('a');
    link.download = filename.replace(/\.[^/.]+$/, '') + '_processed.jpg';
    link.href = src;
    link.click();
}

// 批量下载所有图片
function downloadAllImages() {
    processedImages.forEach((imageData, index) => {
        setTimeout(() => {
            downloadImage(imageData.processedSrc, imageData.name);
        }, index * 200); // 错开下载时间
    });
    
    showNotification('开始批量下载图片', 'success');
}

// 重置工具
function resetTool() {
    uploadedImages = [];
    processedImages = [];
    document.getElementById('imageList').style.display = 'none';
    document.getElementById('processControls').style.display = 'none';
    document.getElementById('fileInput').value = '';
    
    // 滚动到上传区域
    document.getElementById('upload').scrollIntoView({ behavior: 'smooth' });
}

// 显示处理遮罩
function showProcessingOverlay() {
    const overlay = document.getElementById('processingOverlay');
    overlay.style.display = 'flex';
    
    anime({
        targets: overlay,
        opacity: [0, 1],
        duration: 300,
        easing: 'easeOutQuad'
    });
}

// 隐藏处理遮罩
function hideProcessingOverlay() {
    const overlay = document.getElementById('processingOverlay');
    
    anime({
        targets: overlay,
        opacity: [1, 0],
        duration: 300,
        easing: 'easeOutQuad',
        complete: () => {
            overlay.style.display = 'none';
        }
    });
}

// 显示通知
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-20 right-6 z-50 px-6 py-4 rounded-lg text-white font-medium ${
        type === 'success' ? 'bg-green-500' : 
        type === 'error' ? 'bg-red-500' : 
        'bg-blue-500'
    }`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    anime({
        targets: notification,
        translateX: [300, 0],
        opacity: [0, 1],
        duration: 300,
        easing: 'easeOutQuad'
    });
    
    setTimeout(() => {
        anime({
            targets: notification,
            translateX: [0, 300],
            opacity: [1, 0],
            duration: 300,
            easing: 'easeOutQuad',
            complete: () => {
                notification.remove();
            }
        });
    }, 3000);
}

// 格式化文件大小
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 滚动到上传区域
function scrollToUpload() {
    document.getElementById('upload').scrollIntoView({ behavior: 'smooth' });
}

// 显示演示
function showDemo() {
    // 创建一个示例图片进行演示
    const demoImage = {
        id: Date.now(),
        name: 'demo-image.jpg',
        size: 1024000,
        type: 'image/jpeg',
        src: './resources/preview-sample.jpg',
        originalWidth: 1920,
        originalHeight: 1080,
        processed: false
    };
    
    uploadedImages = [demoImage];
    displayImages();
    showProcessControls();
    
    showNotification('演示模式：已加载示例图片', 'info');
}

// 创建粒子背景
function createParticleBackground() {
    const canvas = document.getElementById('particles-canvas');
    const ctx = canvas.getContext('2d');
    
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    const particles = [];
    const particleCount = 50;
    
    // 创建粒子
    for (let i = 0; i < particleCount; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 0.5,
            vy: (Math.random() - 0.5) * 0.5,
            size: Math.random() * 2 + 1,
            opacity: Math.random() * 0.5 + 0.2
        });
    }
    
    // 动画循环
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        particles.forEach(particle => {
            // 更新位置
            particle.x += particle.vx;
            particle.y += particle.vy;
            
            // 边界检查
            if (particle.x < 0 || particle.x > canvas.width) particle.vx *= -1;
            if (particle.y < 0 || particle.y > canvas.height) particle.vy *= -1;
            
            // 绘制粒子
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(0, 212, 255, ${particle.opacity})`;
            ctx.fill();
        });
        
        requestAnimationFrame(animate);
    }
    
    animate();
    
    // 窗口大小改变时调整画布
    window.addEventListener('resize', () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    });
}

// 设置滚动动画
function setupScrollAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, observerOptions);
    
    document.querySelectorAll('.fade-in').forEach(el => {
        observer.observe(el);
    });
}