/*
 * 青音液态玻璃 2.0.0 接入层（MIT, © 2026 Qyin24，源码见 glass/ 目录与 LICENSE-MIT）
 * 全局引用：页面所有按钮统一挂玻璃壳，主操作常驻，次级按钮按住才显现；动态控件由 MutationObserver 补挂。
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

    // 常驻玻璃的主操作（开局 / 撤回 / 复盘控制 / 联机主按钮 / 确认 / 再来一局）
    var PERSISTENT = '.action-btn, #repPrev, #repNext, #repAuto, #netLobbyBtn, .net-btn.pri, #netAskYes, #endReplay, #endNew';

    // 标签切换栏由 G.tabs 统一接管、聊天记录为只读流，均不单独包按钮壳
    function skipped(el) {
      return el.closest('.mobile-tabs') || el.closest('.net-chatlog');
    }

    function mountButton(el) {
      if (G.get(el) || skipped(el)) return;
      if (el.disabled) return; // 禁用按钮保持原生，不挂玻璃按压壳
      var persistent = el.matches(PERSISTENT);
      try { G.button(el, persistent ? {} : { appearance: 'interaction' }); } catch (e) { /* 单个控件降级为原生 */ }
    }

    function sweepButtons(root) {
      var scope = root && root.querySelectorAll ? root : document;
      var list = (root && root.matches && root.matches('button')) ? [root] : scope.querySelectorAll('button');
      Array.prototype.forEach.call(list, mountButton);
    }

    // 全局引用：页面上所有按钮一次挂齐；主操作常驻，其余次级按钮按住才显现
    sweepButtons(document);

    // 动态插入的控件（联机列表 / 弹窗 / 棋谱抽屉 / 聊天气泡）自动补挂，rAF 合帧
    var raf = 0;
    var mo = new MutationObserver(function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; sweepButtons(document); });
    });
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });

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
