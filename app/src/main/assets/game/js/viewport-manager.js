/**
 * 视口管理器
 * 负责横竖屏检测和LCD尺寸调整
 */

// 检测设备方向
function isDevicePortrait() {
    return window.innerHeight > window.innerWidth;
}

function reloadLCD(){
    lcdRotateMode = 0;
    updateViewportScale(1.0, false);
    if (window.BayeRemaster) {
        window.BayeRemaster.layout();
    }
}

// 更新视口缩放设置
function updateViewportScale(scale, enableZoom) {
    var viewport = document.getElementById('viewport');
    if (!viewport) {
        viewport = document.querySelector('meta[name="viewport"]');
    }

    if (viewport) {
        if (enableZoom) {
            // 横屏模式：viewport 固定为 1.0，通过 CSS transform 实现缩放
            // 但是禁用用户手动缩放，因为我们用双指手势控制
            viewport.setAttribute('content',
                'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no');
        } else {
            // 竖屏模式：禁用缩放
            viewport.setAttribute('content',
                'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, minimal-ui');
        }
    }
}
