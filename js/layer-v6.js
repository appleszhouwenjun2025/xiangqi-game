/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

/* ============================================================================
   v6 补全层：房间二维码 / 断线保座重连 / 列表窗口化 / 自动匹配 RPC 兜底
   纯前端叠加，存在性守卫；后端 RPC 与 RLS 见 supabase-schema-v5.sql。
============================================================================ */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  function toast(m) { if (window.XQToast) XQToast(m); }

  /* ---------------- 1. 房间二维码（内嵌编码器，离线可用） ---------------- */
  function inviteLink(code) { return location.origin + location.pathname + '?room=' + code; }
  function drawQR(canvas, text) {
    try {
      if (typeof qrcode === 'undefined') return;
      const qr = qrcode(0, 'M'); qr.addData(text, 'Byte'); qr.make();
      const n = qr.getModuleCount(), pad = 2, size = 148;
      const cell = Math.floor((size - pad * 2) / n);
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#1b2a3a';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(pad + c * cell, pad + r * cell, cell, cell);
      }
    } catch (e) {}
  }
  function ensureQR() {
    const box = $('netRoomView'); if (!box) return;
    let cv = $('netQr');
    if (!cv) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;justify-content:center;margin:6px 0';
      cv = document.createElement('canvas'); cv.id = 'netQr';
      cv.style.cssText = 'border-radius:10px;background:#fff;padding:4px;box-shadow:0 2px 8px rgba(20,50,80,.15)';
      wrap.appendChild(cv);
      const firstActions = box.querySelector('.net-actions');
      box.insertBefore(wrap, firstActions || null);
    }
    const code = ($('netCode') || {}).textContent;
    if (code && code !== '----') drawQR(cv, inviteLink(code));
  }
  setInterval(ensureQR, 800);

  /* ---------------- 2. 断线保座：本地暂存房间，刷新后自动回到房间 ---------------- */
  const resumeKey = 'xq_resume_v1';
  function saveResume(code, host, spec) {
    if (code) LS.set(resumeKey, JSON.stringify({ code, host: !!host, spec: !!spec, at: Date.now() }));
  }
  function clearResume() { LS.set(resumeKey, ''); }
  function readResume() {
    try { const v = JSON.parse(LS.get(resumeKey, 'null')); return v && v.code ? v : null; } catch (e) { return null; }
  }
  if (typeof NET !== 'undefined') {
    // NET 内部调用走闭包变量，属性包装拦不到；这里用定时快照同步暂存
    setInterval(function () {
      if (!NET._dbg) return;
      const d = NET._dbg();
      if (d.room) saveResume(d.room, d.isHost, false);
      else clearResume();
    }, 1000);
  }
  function autoResume() {
    const r = readResume(); if (!r) return;
    if (Date.now() - (r.at || 0) > 30 * 60 * 1000) { clearResume(); return; } // 30 分钟以上视为过期
    if (typeof NET === 'undefined') return;
    NET.openLobby();
    setTimeout(function () { try { NET.joinRoom(r.code, r.host, r.spec); } catch (e) {} }, 900);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoResume); else autoResume();

  /* ---------------- 3. 列表窗口化：历史先渲染 12 条，展开更多 ---------------- */
  function windowRecent() {
    const box = $('recentList'); if (!box) return;
    const items = Array.prototype.slice.call(box.querySelectorAll('[data-recent]'));
    const btn = box.querySelector('.xq-more');
    if (items.length <= 12) { if (btn) btn.remove(); return; }
    const extra = items.slice(12);
    extra.forEach(el => el.style.display = 'none');
    if (!btn) {
      const b = document.createElement('button');
      b.className = 'mini-btn xq-more'; b.style.cssText = 'margin-top:6px';
      b.textContent = '展开全部 (' + items.length + ')';
      box.appendChild(b);
      b.onclick = function () { extra.forEach(el => el.style.display = ''); b.remove(); };
    } else {
      btn.textContent = '展开全部 (' + items.length + ')';
    }
  }
  setInterval(windowRecent, 1000);

  /* ---------------- 4. 快速匹配：优先后端 RPC，回退大厅挑房 ---------------- */
  function localTier() {
    try {
      const E = window.XQ; if (!E || !E.stats) return '';
      const s = E.stats, tot = (s.win || 0) + (s.lose || 0) + (s.draw || 0);
      const rate = tot ? (s.win || 0) / tot : 0;
      if (tot < 5) return '入门';
      if (rate < 0.35) return '初级';
      if (rate < 0.5) return '中级';
      if (rate < 0.65) return '高级';
      if (tot >= 30) return '特级大师';
      return '大师';
    } catch (e) { return ''; }
  }
  function matchViaRpc() {
    if (!(window.SB && SB.matchPlayer && SB.isAuthed && SB.isAuthed())) return false;
    SB.getAccount(function (err, acc) {
      const rating = (acc && acc.rating) || 1200;
      const tier = localTier();
      SB.matchPlayer(rating, tier, function (e, row) {
        if (e || !row || !row.code) return; // 回退原大厅逻辑
        if (typeof NET !== 'undefined') { NET.openLobby(); setTimeout(() => NET.joinRoom(String(row.code), false), 700); }
      });
    });
    return true;
  }
  function bindMatch() {
    const btn = document.querySelector('.tint-net');
    if (!btn || btn.dataset.v6match) return;
    btn.dataset.v6match = '1';
    btn.addEventListener('click', function () { matchViaRpc(); });
  }
  setInterval(bindMatch, 800);
})();
