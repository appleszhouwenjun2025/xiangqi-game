/*
 * 首屏后按需加载编排：
 * 核心脚本（引擎 / 翻译 / 虚拟列表 / 搜索编排 / 联机 / 对局核心）以 defer 直接加载，
 * 保证首屏棋盘与基本交互尽快就绪；其余面板、云端、增强层、题库层、翻译补全层、
 * 二维码编码器、v6 层、PWA 注册等在首屏渲染后按依赖顺序串行注入。
 * 串行加载保证后者注入前者暴露的全局（SB / qrcode / XQ 钩子）。
 */
(function () {
  var LAZY = [
    'js/cloud.js',
    'js/ui-enhance.js',
    'js/panels-a.js',
    'js/panels-b.js',
    'js/layer-60.js',
    'js/layer-v5.js',
    'js/qrcode.js',
    'js/layer-v6.js',
    'js/layer-v11.js',
    'js/layer-v12-ui.js',
    'js/pwa.js'
  ];

  var started = false;
  function loadNext(i) {
    if (i >= LAZY.length) return;
    var s = document.createElement('script');
    s.src = LAZY[i];
    s.defer = true;
    s.onload = function () { loadNext(i + 1); };
    s.onerror = function () { console.error('[xq] 懒加载失败', LAZY[i]); loadNext(i + 1); };
    document.head.appendChild(s);
  }

  function start() {
    if (started) return;
    started = true;
    var idle = window.requestIdleCallback || function (cb) { setTimeout(cb, 200); };
    idle(function () { loadNext(0); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
