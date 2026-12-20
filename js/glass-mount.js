/*
 * 青音液态玻璃 2.0.0 接入层（MIT, © 2026 Qyin24，源码见 glass/ 目录与 LICENSE-MIT）
 * 搭配：1 · 自然融合 —— 主操作常驻柔和玻璃，次级 / 列表按钮按住才显现。
 * 关键调整：不传 backdrop 且未内置 optics 模块，WebGL 深色采样不启用；
 * 仅保留 CSS 磨砂、边缘高光与弹簧按压回弹；不替换原有点击、键盘、表单与 ARIA 行为。
 */
(function () {
  'use strict';

  function ready(cb) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', cb);
    else cb();
  }

  ready(function () {
    var G = window.QyinGlass;
    if (!G) return; // 玻璃脚本未加载时静默降级，不影响原页面

    G.configure({
      reflection: 'crystal',       // 高光/反光强度：subtle .29 / soft .56 / crystal 1
      appearance: 'persistent',    // 主操作常驻；次级按钮单独用 interaction
      theme: 'light',              // 固定浅色玻璃
      quality: 'auto',             // 未传 backdrop 且无 optics 模块，不会启用 WebGL 深色采样
      frost: 1,                    // 磨砂模糊 0–2（越大越糊）
      opacity: 1,                 // 镜片浓度 0–2（越大越实）
      elasticity: 2,              // 按压回弹弹性 0–2（越大越 Q 弹）
      stretch: 2,                 // 按压拉伸形变 0–2（越大越扁鼓）
      follow: 2,                  // 指针跟随灵敏度 0.35–2
      release: 2,                 // 松开回弹 0.35–2（偏小更脆、偏大更柔）
      components: {
        button: { appearance: 'persistent' },
        tabs: { keyboard: true }
      }
    });

    function mountButtons(selector, opts) {
      var els = document.querySelectorAll(selector);
      Array.prototype.forEach.call(els, function (el) {
        if (G.get(el)) return; // 已挂载则只更新配置，避免重复包壳
        try { G.button(el, opts || {}); } catch (e) { /* 单个控件失败不影响其余 */ }
      });
    }

    // 主操作：常驻柔和玻璃（开局 / 撤回 / 复盘控制 / 联机大厅 / 主按钮 / 确认）
    mountButtons(
      '.action-btn, #repPrev, #repNext, #repAuto, #netLobbyBtn, .net-btn.pri, #netAskYes, #endReplay, #endNew'
    );

    // 次级 / 列表按钮：静止接近原样，按住才浮现一圈细光
    mountButtons(
      '.mini-btn, .difficulty-btn, .net-btn:not(.pri), .net-pref, .net-x, .net-ask button, .net-ask .yes, .net-ask .no, [data-q], .drawer-close, #netClose',
      { appearance: 'interaction' }
    );

    // 连续切换栏：移动端面板分组（沿用现有 active 类判定当前项）
    var tabsEl = document.querySelector('.mobile-tabs');
    if (tabsEl) {
      try {
        G.tabs(tabsEl, {
          keyboard: true,
          getSelected: function () {
            var btns = tabsEl.querySelectorAll('button');
            for (var i = 0; i < btns.length; i++) {
              if (btns[i].classList.contains('active')) return i;
            }
            return 0;
          }
        });
      } catch (e) { /* 标签栏降级为原生按钮 */ }
    }

    // 滑块：复盘进度条（保留原生 input 作为键盘 / 表单目标）
    var slider = document.getElementById('repSlider');
    if (slider) { try { G.slider(slider, {}); } catch (e) {} }

    // 开关：只看等待中
    var sw = document.getElementById('filterWaiting');
    if (sw) { try { G.switch(sw, {}); } catch (e) {} }

    // 棋盘皮肤 / 内容重绘后提示玻璃重绘
    window.addEventListener('resize', function () { G.refresh(); });
  });
})();
