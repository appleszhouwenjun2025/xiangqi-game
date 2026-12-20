/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

window.addEventListener('error', e => {
  if (/ResizeObserver loop/i.test(e.message || '')) return;
  const s = document.getElementById('statusBox');
  if (s) s.textContent = '⚠️ 出错：' + (e.message || e.error);
});

// 统一文案翻译：注册表由后续语言层填充；__tr 按原文或模板归一化查找
window.__TR = window.__TR || { zhH: {}, en: {} };
window.__tr = function (s) {
  if (s == null) return s;
  var L = 'zh';
  try { L = localStorage.getItem('xq-lang') || 'zh'; } catch (e) {}
  if (L === 'zh') return s;
  var reg = window.__TR[L]; if (!reg) return s;
  if (reg[s] != null) return reg[s];
  var norm = function (x) { return String(x).replace(/\$\{[^}]*\}/g, '#').replace(/\d+/g, '#'); };
  var ns = norm(s);
  for (var k in reg) { if (norm(k) === ns) return reg[k]; }
  return s;
};
