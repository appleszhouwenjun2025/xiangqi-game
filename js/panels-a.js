/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

/* ============================== 扩展功能（第二批建议） ============================== */
(function () {
  if (typeof window.XQ === 'undefined') return;
  const $ = id => document.getElementById(id);

  // 视角翻转
  const flipBtn = $('flipBtn');
  if (flipBtn) flipBtn.addEventListener('click', () => {
    const b = window.XQ.board;
    window.XQ.setPerspective(!b.flipped);
  });

  // 高对比模式
  const contrastBtn = $('contrastBtn');
  if (contrastBtn) contrastBtn.addEventListener('click', () => {
    document.body.classList.toggle('high-contrast');
    contrastBtn.classList.toggle('active', document.body.classList.contains('high-contrast'));
  });

  // 导出当前棋盘 PNG
  const pngBtn = $('pngBtn');
  if (pngBtn) pngBtn.addEventListener('click', () => window.XQ.exportBoardPNG());

  // 棋子字体
  const fontSel = $('fontSel');
  if (fontSel) fontSel.addEventListener('change', () => {
    window.XQ.board.fontFamily = fontSel.value;
    window.XQ.board.draw();
  });

  // AI 风格
  const aiStyleSel = $('aiStyleSel');
  if (aiStyleSel) aiStyleSel.addEventListener('change', () => window.XQ.setAiStyle(aiStyleSel.value));

  // FEN 摆局面（打谱）
  const fenLoad = $('fenLoad'), fenInput = $('fenInput');
  if (fenLoad && fenInput) fenLoad.addEventListener('click', () => {
    const fen = fenInput.value.trim();
    if (!fen) { window.XQ.appendLog('请先粘贴 FEN 字符串'); return; }
    window.XQ.loadFEN(fen);
    fenInput.value = '';
  });

  // 数据备份 / 清除
  const dataExport = $('dataExport');
  if (dataExport) dataExport.addEventListener('click', () => {
    const payload = {
      stats: window.XQ.stats,
      game: (() => { try { return JSON.parse(localStorage.getItem('xq_game_v1') || 'null'); } catch (e) { return null; } })()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'xiangqi-backup.json';
    a.click();
    window.XQ.appendLog('💾 已导出本地数据备份');
  });
  const dataClear = $('dataClear');
  if (dataClear) dataClear.addEventListener('click', () => {
    if (!confirm('确定清除本地战绩、棋谱与设置缓存？')) return;
    ['xq_stats_v1', 'xq_game_v1', 'xiangqi_nick_v1'].forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    window.XQ.reload();
  });

  // 最近对局列表初始化
  try { window.XQ.refreshRecentList(); } catch (e) {}

  // 棋谱区点击逻辑由第三批脚本统一处理（条目跳转 / 空白退出复盘）

  // 键盘操作：←/→ 复盘，Esc 退出复盘，空格新局
  document.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (e.key === 'ArrowLeft') { const p = document.getElementById('repPrev'); if (p) p.click(); }
    else if (e.key === 'ArrowRight') { const n = document.getElementById('repNext'); if (n) n.click(); }
    else if (e.key === 'Escape') { try { window.XQ.exitReplay(); } catch (err) {} }
  });
})();
