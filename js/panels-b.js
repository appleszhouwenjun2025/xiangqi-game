/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

/* ============================== 第三批：可视化 / 习题 / 分享 / 无障碍 ============================== */
(function () {
  if (typeof window.XQ === 'undefined') return;
  const $ = id => document.getElementById(id);

  // 全局异常兜底：记录到棋谱日志，避免静默失败；过滤 ResizeObserver 良性循环警告
  function benignError(msg) { return /ResizeObserver loop/i.test(String(msg || '')); }
  window.addEventListener('error', e => {
    var msg = e.message || '未知错误';
    if (benignError(msg)) return;
    try { window.XQ.appendLog('⚠️ 脚本异常：' + msg); } catch (_) {}
  });
  window.addEventListener('unhandledrejection', e => {
    var msg = e.reason && e.reason.message || e.reason || '未知';
    if (benignError(msg)) return;
    try { window.XQ.appendLog('⚠️ 异步异常：' + msg); } catch (_) {}
  });

  // 色盲配色
  const cbBtn = $('cbBtn');
  if (cbBtn) cbBtn.addEventListener('click', () => {
    const on = !$('cbBtn').classList.contains('active');
    window.XQ.setColorblind(on);
    cbBtn.classList.toggle('active', on);
  });

  // 网格线粗细
  const gridSel = $('gridSel');
  if (gridSel) gridSel.addEventListener('change', () => window.XQ.setGridWidth(gridSel.value));

  // 残局习题（由易到难，逐题切换）
  const PUZZLES = [
    { title: '入门·车胜单将', fen: '9/9/9/9/9/9/4k4/9/9/3K3R1 w - - 0 1', tip: '用车控制横线或纵线，逐步逼将' },
    { title: '简单·车控中路', fen: '9/9/9/9/9/4k4/9/9/3K4R/9 w - - 0 1', tip: '先把车调到能封死将路的位置' },
    { title: '进阶·马兵配合', fen: '9/9/9/9/3p4/9/4k4/9/3K4N/9 w - - 0 1', tip: '马控点位，兵慢慢推进，注意别送兵' }
  ];
  let puzzleIdx = 0;
  const puzzleBtn = $('puzzleBtn');
  if (puzzleBtn) puzzleBtn.addEventListener('click', () => {
    const p = PUZZLES[puzzleIdx % PUZZLES.length];
    puzzleIdx++;
    window.XQ.loadFEN(p.fen);
    window.XQ.appendLog('🧩 ' + p.title + '：' + p.tip);
  });
  // AI 参考着法
  const hintBtn = $('hintBtn');
  if (hintBtn) hintBtn.addEventListener('click', () => window.XQ.suggestMove());

  // 分享图：棋盘 + 结果标题；已配置云端时同时生成可回看的分享链接
  const shareBtn = $('shareBtn');
  if (shareBtn) shareBtn.addEventListener('click', () => {
    const src = window.XQ.board.canvas;
    const out = document.createElement('canvas');
    out.width = src.width; out.height = src.height + 70;
    const c = out.getContext('2d');
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, out.width, out.height);
    c.drawImage(src, 0, 70);
    c.fillStyle = '#25405c'; c.font = 'bold 24px KaiTi, sans-serif'; c.textAlign = 'center';
    c.fillText('中国象棋 · 对局分享', out.width / 2, 38);
    const status = $('statusBox') ? $('statusBox').textContent : '';
    c.fillStyle = '#6f93b4'; c.font = '14px sans-serif';
    c.fillText(status, out.width / 2, 60);
    const a = document.createElement('a');
    a.href = out.toDataURL('image/png'); a.download = 'xiangqi-share.png'; a.click();
    window.XQ.appendLog('🖼 分享图已生成');
    if (window.SB && window.SB.configured()) {
      const los = window.XQ.historyMoves || [];
      SB.shareCreate({ result: status, moves: los.length, note: '', los }, (err, id) => {
        if (err || !id) return;
        const link = location.origin + location.pathname + '?share=' + id;
        try {
          var cp = navigator.clipboard && navigator.clipboard.writeText(link);
          if (cp && typeof cp.then === 'function') {
            cp.then(function () { window.XQ.appendLog('🔗 分享链接已复制：' + link); },
                   function () { window.XQ.appendLog('🔗 分享链接：' + link); });
          } else { window.XQ.appendLog('🔗 分享链接已复制：' + link); }
        }
        catch (e) { window.XQ.appendLog('🔗 分享链接：' + link); }
      });
    }
  });

  // 棋谱条目点击跳转到对应一手
  const logBox = $('logBox');
  if (logBox) logBox.addEventListener('click', e => {
    const entry = e.target.closest('.log-entry');
    if (entry) {
      const idx = +entry.dataset.idx;
      if (!isNaN(idx)) { window.XQ.replayTo(idx); entry.classList.add('cur'); }
    } else {
      window.XQ.exitReplay();
    }
  });

  // 复盘自动播放
  let autoTimer = null;
  const repAuto = $('repAuto');
  if (repAuto) repAuto.addEventListener('click', () => {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; repAuto.textContent = '▶ 自动'; return; }
    const total = (window.XQ.historyMoves || []).length;
    if (!total) return;
    repAuto.textContent = '⏸ 停止';
    autoTimer = setInterval(() => {
      window.XQ.replayNext();
      const pos = $('repPos') ? $('repPos').textContent : '';
      if (pos.indexOf(total + ' /') === 0) { clearInterval(autoTimer); autoTimer = null; repAuto.textContent = '▶ 自动'; }
    }, 1200);
  });

  // 本地导出棋谱（中文记谱 + 坐标）
  const exportBtn = $('exportBtn');
  if (exportBtn) exportBtn.addEventListener('click', () => window.XQ.exportPGN());
  // 导入坐标棋谱复盘
  const importBtn = $('importBtn');
  if (importBtn) importBtn.addEventListener('click', () => {
    const text = window.prompt('粘贴棋谱文本（含 a0a1 形式的坐标即可）：');
    if (text && text.trim()) window.XQ.importMoves(text);
  });

  // 子力评分曲线
  const curve = $('curveCanvas');
  function drawCurve() {
    if (!curve) return;
    const los = window.XQ.historyMoves;
    if (!los || los.length < 2) { curve.style.display = 'none'; return; }
    curve.style.display = 'block';
    const c = curve.getContext('2d');
    const W = curve.width, H = curve.height;
    c.clearRect(0, 0, W, H);
    c.strokeStyle = '#e3eefb'; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
    const snap = new XiangqiEngine(); snap.newGame('');
    const diffs = [];
    const VAL = { 1: 90, 5: 40, 3: 45, 6: 20, 2: 20, 4: 10, 7: 0, 9: 90, 13: 40, 11: 45, 14: 20, 10: 20, 12: 10, 15: 0 };
    for (let i = 0; i < los.length; i++) {
      snap.doMove(snap._makeMove(los[i][0], los[i][1]));
      let d = 0;
      for (let s = 0; s < 90; s++) { const p = snap.board[s]; if (!p) continue; d += (p <= 7 ? 1 : -1) * (VAL[p] || 0); }
      diffs.push(d);
    }
    const max = Math.max(20, ...diffs.map(Math.abs));
    c.strokeStyle = '#6aabf2'; c.lineWidth = 2; c.beginPath();
    diffs.forEach((d, i) => {
      const x = (i / (diffs.length - 1)) * W;
      const y = H / 2 - (d / max) * (H / 2 - 6);
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    });
    c.stroke();
  }
  // 每次刷新棋盘后重绘曲线
  const origRefresh = window.XQ.refreshBoard;
  window.XQ.refreshBoard = function () { origRefresh.apply(this, arguments); drawCurve(); };
  drawCurve();

  // 离线时联机按钮置灰
  const netBtn = $('netLobbyBtn');
  function syncOnline() {
    if (!netBtn) return;
    const offline = typeof navigator.onLine === 'boolean' && !navigator.onLine;
    netBtn.disabled = offline;
    netBtn.title = offline ? '当前离线，联机功能不可用' : '进入联机大厅';
  }
  syncOnline();
  window.addEventListener('online', syncOnline);
  window.addEventListener('offline', syncOnline);

  // 使用时长提醒（25 分钟一次，仅提示不阻断）
  let reminded = false;
  setInterval(() => {
    if (reminded) return;
    reminded = true;
    try { alert('已对局约 25 分钟，注意休息、活动一下眼睛。'); } catch (e) {}
  }, 25 * 60 * 1000);

  // 基础无障碍：为主要控件补 aria 标签
  document.querySelectorAll('button').forEach(b => {
    if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.textContent.trim() || '按钮');
  });
})();
