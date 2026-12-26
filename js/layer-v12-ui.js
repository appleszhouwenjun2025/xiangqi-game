/* v12 UI 体系层：90 项 UI 建议补充（纯前端叠加，全部存在性守卫，不改动引擎核心） */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const tr = s => (typeof window.__tr === 'function' ? window.__tr(s) : s);
  function toast(m, k) { if (window.XQToast) XQToast(m, k); }
  function el(tag, cls, txt) { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function rowIn(gid) { const g = $(gid); if (!g) return null; const r = el('div', 'tool-row'); g.appendChild(r); return r; }
  function mkSel(id, title, opts, val) {
    const s = document.createElement('select');
    s.id = id; s.className = 'mini-select'; s.title = title; s.setAttribute('aria-label', title);
    opts.forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = tr(t); s.appendChild(o); });
    if (val != null) s.value = val;
    return s;
  }

  /* ---------- 偏好读取 ---------- */
  const P = {
    glass: LS.get('xq-glass', 'std'),
    bgtex: LS.get('xq-bgtex', 'plain'),
    marker: LS.get('xq-marker', 'dot'),
    linecolor: LS.get('xq-linecolor', ''),
    thememode: LS.get('xq-thememode', 'auto'),
    mirror: LS.get('xq-mirror', '0'),
    hintClosed: LS.get('xq-hint-closed', '0') === '1'
  };

  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function themeIsDark() {
    if (P.thememode === 'dark') return true;
    if (P.thememode === 'light') return false;
    return !!(mq && mq.matches);
  }
  function applyThemeMode() {
    // 跟随系统：按系统深浅；手动锁定浅色/深色直接覆盖面板配色（棋盘皮肤按钮仍可再切）
    const dark = themeIsDark();
    document.body.dataset.theme = dark ? 'dark' : 'blue';
  }
  function applyVisual() {
    document.body.dataset.glass = P.glass;
    document.body.dataset.bgtex = P.bgtex;
    document.body.dataset.mirror = P.mirror;
    applyThemeMode();
  }
  function applyBoardPrefs() {
    if (!window.XQ || !XQ.board) return;
    XQ.setMarkerStyle(P.marker);
    XQ.setLineColor(P.linecolor);
  }
  applyVisual();

  let tries = 0;
  const bover = setInterval(() => {
    if (window.XQ && XQ.board) { applyBoardPrefs(); clearInterval(bover); }
    else if (++tries > 40) clearInterval(bover);
  }, 300);

  /* ---------- 设置控件注入到「设置」分组 ---------- */
  const settings = $('settingsGroup');

  /* 1. 玻璃质感 + 背景纹理 */
  const r1 = rowIn('settingsGroup');
  if (r1) {
    const glassSel = mkSel('glassSel', '玻璃质感', [['clear', '通透'], ['std', '标准'], ['frost', '磨砂']], P.glass);
    const bgSel = mkSel('bgtexSel', '背景纹理', [['plain', '纯色'], ['grid', '细网格'], ['glow', '柔光斑']], P.bgtex);
    glassSel.addEventListener('change', () => { P.glass = glassSel.value; LS.set('xq-glass', P.glass); applyVisual(); });
    bgSel.addEventListener('change', () => { P.bgtex = bgSel.value; LS.set('xq-bgtex', P.bgtex); applyVisual(); });
    r1.append(glassSel, bgSel);
  }

  /* 2. 落点标记样式 + 网格线颜色 */
  const r2 = rowIn('settingsGroup');
  if (r2) {
    const markerSel = mkSel('markerSel', '落点标记样式', [['dot', '圆点'], ['ring', '圆环'], ['arrow', '箭头']], P.marker);
    const lineSel = mkSel('lineColorSel', '网格线颜色', [['', '跟随主题'], ['#4f93d8', '蓝色'], ['#5b4a33', '墨褐'], ['#8fa6c4', '浅灰']], P.linecolor);
    markerSel.addEventListener('change', () => { P.marker = markerSel.value; LS.set('xq-marker', P.marker); applyBoardPrefs(); });
    lineSel.addEventListener('change', () => { P.linecolor = lineSel.value; LS.set('xq-linecolor', P.linecolor); applyBoardPrefs(); });
    r2.append(markerSel, lineSel);
  }

  /* 3. 主题跟随 + 左撇子镜像 */
  const r3 = rowIn('settingsGroup');
  if (r3) {
    const themeSel = mkSel('themeModeSel', '深浅色主题', [['auto', '跟随系统'], ['light', '浅色'], ['dark', '深色']], P.thememode);
    const mirrorBtn = el('button', 'mini-btn' + (P.mirror === '1' ? ' active' : ''), tr(P.mirror === '1' ? '🪞 镜像开' : '🪞 左撇子镜像'));
    mirrorBtn.title = tr('左撇子镜像');
    themeSel.addEventListener('change', () => { P.thememode = themeSel.value; LS.set('xq-thememode', P.thememode); applyThemeMode(); });
    mirrorBtn.addEventListener('click', () => {
      P.mirror = P.mirror === '1' ? '0' : '1'; LS.set('xq-mirror', P.mirror);
      document.body.dataset.mirror = P.mirror;
      mirrorBtn.classList.toggle('active', P.mirror === '1');
      mirrorBtn.textContent = tr(P.mirror === '1' ? '🪞 镜像开' : '🪞 左撇子镜像');
    });
    r3.append(themeSel, mirrorBtn);
  }

  /* 系统主题变化时实时跟随（auto 模式） */
  if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (P.thememode === 'auto') applyThemeMode(); });

  /* ---------- 新手提示可关闭并记忆 ---------- */
  const hint = $('onboardHint');
  if (hint) {
    if (P.hintClosed) hint.style.display = 'none';
    else {
      const close = el('button', 'mini-btn', '✕');
      close.title = tr('关闭新手提示'); close.type = 'button';
      close.style.cssText = 'flex:0 0 auto;padding:2px 8px;margin-left:6px';
      close.addEventListener('click', () => { P.hintClosed = true; LS.set('xq-hint-closed', '1'); hint.style.display = 'none'; });
      hint.appendChild(close);
    }
  }

  /* ---------- 危险操作按钮统一警示色 ---------- */
  ['dataClear', 'sbDelete', 'netResign', 'sbLogout'].forEach(id => {
    const b = $(id); if (b) b.classList.add('danger');
  });

  /* ---------- 聊天 / 昵称输入聚焦时滚动到可见（移动端键盘避让） ---------- */
  ['netChatInput', 'netNickInput', 'netNickInput2'].forEach(id => {
    const i = $(id); if (!i) return;
    i.addEventListener('focus', () => setTimeout(() => i.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300));
  });

  /* ---------- 复制房间码 / 邀请链接反馈 ---------- */
  ['netCopy', 'netInvite'].forEach(id => {
    const b = $(id); if (!b) return;
    b.addEventListener('click', () => setTimeout(() => toast('🔗 已复制到剪贴板'), 200));
  });

  /* ---------- 聊天框回车发送 ---------- */
  const chat = $('netChatInput'), send = $('netChatSend');
  if (chat && send) chat.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); send.click(); } });

  /* ---------- 在线 / 离线状态提示 ---------- */
  window.addEventListener('online', () => toast('🌐 网络已恢复'));
  window.addEventListener('offline', () => toast('📡 当前离线，数据将先保存在本机', 'err'));

  /* ---------- 云端列表骨架屏占位（内容就绪后移除） ---------- */
  const cl = $('cloudList');
  if (cl && !cl.children.length) {
    cl.classList.add('skeleton');
    let n = 0;
    const sk = setInterval(() => {
      if ((cl.children.length > 1) || ++n > 10) { cl.classList.remove('skeleton'); clearInterval(sk); }
    }, 300);
  }

  /* ---------- 终局棋盘边框跟随将军状态呼吸 ---------- */
  const wrap = document.querySelector('.board-wrapper');
  setInterval(() => {
    const st = $('statusBox'); if (!st || !wrap) return;
    wrap.classList.toggle('check-alert', /被将军|将军/.test(st.textContent || ''));
  }, 500);

  /* ---------- 棋谱记录折叠开关 ---------- */
  const logBox = $('logBox');
  if (logBox) {
    const toggle = el('button', 'mini-btn', tr('📖 棋谱'));
    toggle.title = tr('展开 / 收起棋谱记录'); toggle.type = 'button';
    toggle.addEventListener('click', () => logBox.classList.toggle('collapsed'));
    const bar = document.querySelector('.replay-bar');
    if (bar) bar.appendChild(toggle);
  }
})();
