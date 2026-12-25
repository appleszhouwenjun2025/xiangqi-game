/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

/* ============================================================================
   v11 增强层（批次：计时钟 / 复盘自动播放 / 联机延迟 / 更新提示 / 退出确认）
   纯前端叠加，不改动引擎闭包核心；所有访问均做存在性守卫。
============================================================================ */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const tr = s => (typeof window.__tr === 'function' ? window.__tr(s) : s);
  function toast(msg, kind) { if (window.XQToast) XQToast(msg, kind); }
  function xq() { return window.XQ; }

  /* ======================================================================
     1. 对局计时钟（时间控制：不限 / 3 分 / 5 分 / 10 分）
     主动方计时，超时判负；新局 / 棋谱清空时自动重置。
  ====================================================================== */
  const CONTROLS = [
    { v: 0, label: '不限时' },
    { v: 180, label: '3 分钟' },
    { v: 300, label: '5 分钟' },
    { v: 600, label: '10 分钟' }
  ];
  let clockCtl = parseInt(LS.get('xq-clock-control', '0'), 10) || 0;
  let remaining = { 0: clockCtl, 1: clockCtl };
  let lastLen = -1;
  let clockTimer = null;
  let clockStopped = false;

  const settingsGroup = $('settingsGroup');
  const clkRow = document.createElement('div');
  clkRow.className = 'tool-row';
  const clkSel = document.createElement('select');
  clkSel.className = 'mini-select';
  clkSel.title = '对局计时钟';
  clkSel.setAttribute('aria-label', '对局用时控制');
  CONTROLS.forEach(c => {
    const o = document.createElement('option');
    o.value = String(c.v); o.textContent = tr(c.label);
    if (c.v === clockCtl) o.selected = true;
    clkSel.appendChild(o);
  });
  const clkRed = document.createElement('span');
  const clkBlack = document.createElement('span');
  clkRed.className = 'chip'; clkBlack.className = 'chip';
  const clkBox = document.createElement('div');
  clkBox.className = 'xq-meta-row';
  clkBox.style.margin = '4px 0';
  clkBox.append(clkRed, clkBlack);
  clkRow.appendChild(clkSel);

  function fmt(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  function renderClock(active) {
    const label = side => clockCtl === 0 ? '不限时' : fmt(remaining[side]);
    clkRed.textContent = tr('🔴 红方 ') + label(0);
    clkBlack.textContent = tr('⚫ 黑方 ') + label(1);
    clkRed.classList.toggle('adv-r', active === 0 && remaining[0] <= 30);
    clkBlack.classList.toggle('adv-b', active === 1 && remaining[1] <= 30);
    clkRed.classList.toggle('even', active !== 0);
    clkBlack.classList.toggle('even', active !== 1);
  }
  function resetClocks() {
    remaining = { 0: clockCtl, 1: clockCtl };
    clockStopped = clockCtl === 0;
    renderClock(-1);
  }
  clkSel.addEventListener('change', () => {
    clockCtl = parseInt(clkSel.value, 10) || 0;
    LS.set('xq-clock-control', String(clockCtl));
    resetClocks();
  });

  function onTimeout(loser) {
    clockStopped = true;
    const E = xq();
    if (!E) return;
    const online = E.netOn();
    let msg;
    if (!online) {
      const iAmLoser = loser === E.playerSide;
      E.recordResult(iAmLoser ? 'lose' : 'win');
      msg = iAmLoser ? '⏰ 你超时判负' : '⏰ 对手超时，你获胜';
    } else {
      const my = (typeof NET !== 'undefined' && typeof NET.myColor === 'function') ? NET.myColor() : null;
      msg = (loser === my) ? '⏰ 你超时判负' : '⏰ 对手超时判负';
    }
    E.appendLog(msg);
    E.setStatus(msg);
    renderClock(loser);
  }

  function tickClock() {
    const E = xq();
    if (!E || !E.engine) return;
    const len = E.historyLen;
    if (lastLen >= 0 && len < lastLen) resetClocks(); // 新局 / 重开
    lastLen = len;
    if (clockCtl === 0 || clockStopped || E.onlineOver || E.spectator) { renderClock(-1); return; }
    const side = E.engine.sideToMove;
    remaining[side]--;
    renderClock(side);
    if (remaining[side] <= 0) onTimeout(side);
  }
  if (settingsGroup) {
    settingsGroup.appendChild(clkRow);
    const scoreBar = $('scoreBar');
    if (scoreBar && scoreBar.parentNode) scoreBar.parentNode.insertBefore(clkBox, scoreBar.nextSibling);
  }
  resetClocks();
  clockTimer = setInterval(tickClock, 1000);

  /* ======================================================================
     1b. 音效分项开关（走子 / 吃子 / 将军 / 胜负；总开关关闭时禁用）
  ====================================================================== */
  const soundRow = document.createElement('div');
  soundRow.className = 'tool-row';
  const SOUND_ITEMS = [['move', '走子'], ['capture', '吃子'], ['check', '将军'], ['win', '胜负']];
  const soundBoxes = [];
  function renderSoundToggles() {
    const E = xq(); if (!E) return;
    const cfg = E.getSoundCfg ? E.getSoundCfg() : { on: true, move: true, capture: true, check: true, win: true };
    soundBoxes.forEach(b => { b.disabled = !cfg.on; b.checked = !!cfg[b.dataset.k]; });
  }
  SOUND_ITEMS.forEach(([k, label]) => {
    const lab = document.createElement('label');
    lab.className = 'mini-btn';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.dataset.k = k;
    cb.addEventListener('change', () => { const E = xq(); if (E && E.setSoundCategory) E.setSoundCategory(k, cb.checked); });
    lab.appendChild(cb); lab.appendChild(document.createTextNode(' ' + tr(label)));
    soundRow.appendChild(lab); soundBoxes.push(cb);
  });
  if (settingsGroup) settingsGroup.appendChild(soundRow);
  const soundToggle = $('soundToggle');
  if (soundToggle) soundToggle.addEventListener('click', () => setTimeout(renderSoundToggles, 0));
  renderSoundToggles();

  /* ======================================================================
     2. 复盘自动播放 + 速度档位（repAuto 原为未绑定按钮，此处补齐）
  ====================================================================== */
  const repAuto = $('repAuto');
  const repBar = document.querySelector('.replay-bar');
  const repSpeed = document.createElement('select');
  repSpeed.id = 'repSpeed';
  repSpeed.className = 'mini-select';
  repSpeed.title = '自动播放速度';
  repSpeed.setAttribute('aria-label', '复盘自动播放速度');
  const SPEEDS = [
    { v: '600', label: '快 0.6s' },
    { v: '1000', label: '标准 1s' },
    { v: '1600', label: '慢 1.6s' }
  ];
  SPEEDS.forEach(s => {
    const o = document.createElement('option');
    o.value = s.v; o.textContent = tr(s.label);
    if (s.v === LS.get('xq-replay-speed', '1000')) o.selected = true;
    repSpeed.appendChild(o);
  });
  let autoTimer = null, autoOn = false;

  function stopAuto() {
    autoOn = false;
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    if (repAuto) repAuto.textContent = '▶ 自动';
  }
  function startAuto() {
    const E = xq();
    if (!E) return;
    stopAuto();
    autoOn = true;
    if (repAuto) repAuto.textContent = '⏸ 暂停';
    const iv = parseInt(repSpeed.value, 10) || 1000;
    autoTimer = setInterval(() => {
      const e = xq();
      if (!e) { stopAuto(); return; }
      if (e.viewIndex < 0 || e.viewIndex >= e.historyLen - 1) { stopAuto(); return; }
      e.replayNext();
    }, iv);
  }
  if (repAuto) {
    repAuto.addEventListener('click', () => { autoOn ? stopAuto() : startAuto(); });
    repSpeed.addEventListener('change', () => {
      LS.set('xq-replay-speed', repSpeed.value);
      if (autoOn) startAuto();
    });
    if (repBar) repBar.appendChild(repSpeed);
    // 手动步进 / 拖动进度条时停止自动播放
    ['repPrev', 'repNext', 'repSlider'].forEach(id => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('click', stopAuto, true);
      el.addEventListener('input', stopAuto, true);
    });
  }

  /* ======================================================================
     3. 联机延迟展示（复用 NET 心跳 ping 时延）
  ====================================================================== */
  function refreshNetLatency() {
    const broker = $('netBroker');
    if (!broker || typeof NET === 'undefined' || !NET.online || !NET.online()) return;
    const lat = typeof NET.latency === 'function' ? NET.latency() : 0;
    broker.textContent = lat > 0 ? ('延迟 ' + lat + ' ms') : '';
  }
  setInterval(refreshNetLatency, 1000);

  /* ======================================================================
     4. 退出房间二次确认（捕获阶段，先于 net.js 绑定）
  ====================================================================== */
  const leaveBtn = $('netLeave');
  if (leaveBtn) {
    leaveBtn.addEventListener('click', function (ev) {
      if (leaveBtn.dataset.confirmed === '1') return;
      if (!confirm(tr('确定退出房间？未完成对局将中断。'))) {
        ev.stopPropagation();
        ev.preventDefault();
      } else {
        leaveBtn.dataset.confirmed = '1';
      }
    }, true);
  }

  /* ======================================================================
     5. Service Worker 更新就绪提示（controllerchange 后温和提示刷新）
  ====================================================================== */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      toast(tr('新版本已就绪，刷新页面生效'), 'ok');
    });
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.getRegistration().then(reg => {
        if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
      }).catch(() => {});
    }
  }
})();
