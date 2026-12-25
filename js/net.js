/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

/* ==================== 🌐 联机大厅（MQTT over WebSocket · 公共 broker · 零后端） ====================
   移植自 Estheria-star/gomoku 的联机方案：
   大厅主题广播房间心跳（12s 过期）；房间主题握手 / 落子 / 悔棋 / 再战 / 认输 / 聊天 / 心跳对账；
   每条落子带完整棋谱，丢包重连后按全量棋谱自愈。 */
var NET = (function () {
  'use strict';
  var LB = 'doubao/xiangqi/v1/lobby';
  var RK = 'doubao/xiangqi/v1/room/';
  var BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  var cid = 'xq_' + Math.random().toString(36).slice(2, 8);
  function t(x) { return typeof __tr === 'function' ? __tr(x) : x; }

  var client = null, connecting = false, connCbs = [], libState = 0;
  var room = null, isHost = false, myColor = null, oppIn = false, playing = false;
  var pref = 'random', lastRoundAt = 0;
  var nick = '', oppNick = '';
  var guestCid = '', hiSent = false;
  try { nick = String(localStorage.getItem('xiangqi_nick_v1') || '').trim().slice(0, 12); } catch (e) {}
  var oppSeenAt = 0, lobbyMap = {}, seenSeqS = 0, seenSeqR = 0, hbTimer = null, uiTimer = null;

  var hooks = {
    getMoves: function () { return []; },
    historyLen: function () { return 0; },
    replay: function () { return false; },
    applyOppMove: function () { return false; },
    onResign: function () {},
    beginMatch: function () {},
    newRound: function () {},
    undoApply: function () {},
    isGameOver: function () { return false; },
    sideToMove: function () { return 0; },
    onLeave: function () {},
    onDraw: function () {}
  };
  var isSpectator = false, latencyMs = 0;

  function $(id) { return document.getElementById(id); }
  function toastMsg(s) {
    try {
      var el = document.getElementById('netToast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'netToast';
        el.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%) translateY(-8px);opacity:0;z-index:300;background:rgba(37,64,92,.92);color:#fff;border-radius:999px;padding:9px 18px;font:700 13px/1.4 system-ui,sans-serif;transition:all .25s ease;pointer-events:none;max-width:86vw;text-align:center;white-space:pre-wrap';
        document.body.appendChild(el);
      }
      el.textContent = __tr(s);
      el.style.opacity = '1';
      el.style.transform = 'translateX(-50%) translateY(0)';
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.style.opacity = '0'; el.style.transform = 'translateX(-50%) translateY(-8px)'; }, 2400);
    } catch (e) {}
  }
  function sanitizeCode(s) { s = String(s || '').replace(/\D/g, '').slice(0, 4); return s.length === 4 ? s : null; }
  function setConn(state) {
    var el = $('netConn'); if (!el) return;
    var m = { off: '○ 未连接', ing: '◌ 正在连接大厅…', on: '● 已连接大厅', lost: '◌ 断线重连中…', fail: '✕ 连接失败' };
    el.innerText = m[state] || m.off;
  }
  function setBroker(name) { var el = $('netBroker'); if (el) el.innerText = name ? ('broker: ' + name) : ''; }

  function ensureLib(cb, err) {
    if (window.mqtt) return cb();
    if (libState === 2) return err();
    var srcs = ['https://cdn.jsdelivr.net/npm/mqtt@5.14.1/dist/mqtt.min.js', 'https://unpkg.com/mqtt@5.14.1/dist/mqtt.min.js'];
    (function next(i) {
      if (i >= srcs.length) { libState = 2; err(); return; }
      var s = document.createElement('script');
      s.src = srcs[i];
      s.onload = function () { window.mqtt ? cb() : next(i + 1); };
      s.onerror = function () { next(i + 1); };
      document.head.appendChild(s);
    })(0);
  }

  var clients = {}, pubSeq = 0, seenMids = [], seenMidSet = {}, hadConn = false;
  function connNames() {
    var out = [];
    for (var k in clients) {
      if (clients[k] && clients[k].connected) out.push(k.split('//')[1].split(':')[0].split('.').slice(-2, -1)[0]);
    }
    return out;
  }
  function connCount() { return connNames().length; }
  function anyConn() { return connCount() > 0; }
  function refreshConn() {
    var n = connCount();
    if (n > 0) { hadConn = true; setConn('on'); setBroker(connNames().join(' + ')); }
    else if (connecting) setConn('ing');
    else setConn(hadConn ? 'lost' : 'off');
  }
  function subscribeAll(topic, qos) {
    for (var k in clients) { try { if (clients[k] && clients[k].connected) clients[k].subscribe(topic, { qos: qos || 0 }); } catch (e) {} }
  }
  function unsubscribeAll(topic) {
    for (var k in clients) { try { if (clients[k] && clients[k].connected) clients[k].unsubscribe(topic); } catch (e) {} }
  }
  function seenMid(m) {
    var id = m.mid;
    if (!id) return false;
    if (seenMidSet[id]) return true;
    seenMidSet[id] = 1; seenMids.push(id);
    if (seenMids.length > 500) { var o = seenMids.shift(); delete seenMidSet[o]; }
    return false;
  }
  function tryBroker(url, onSettled) {
    var cl, ok = false, first = true, fails = 0, ended = false;
    try {
      cl = mqtt.connect(url, { clientId: cid, connectTimeout: 9000, reconnectPeriod: 6000, keepalive: 30, clean: true });
    } catch (e) { onSettled(false); return; }
    clients[url] = cl;
    function dropSelf() {
      if (ended) return; ended = true;
      try { cl.end(true); } catch (e) {}
      delete clients[url];
    }
    cl.on('connect', function () {
      ok = true; fails = 0; refreshConn();
      subscribeAll(LB, 0);
      if (room) {
        subscribeAll(RK + room, 1);
        if (isHost) announce();
        else if (!oppIn && !hiSent) { hiSent = true; pub(RK + room, { t: 'hi', nk: nick || '' }, 1); }
      }
      connCbs.splice(0).forEach(function (f) { f(null); });
      if (first) { first = false; onSettled(true); }
    });
    cl.on('close', function () {
      if (!ok) { fails++; if (fails >= 3) dropSelf(); }
      refreshConn();
    });
    cl.on('offline', function () { refreshConn(); });
    cl.on('error', function () {
      if (!ok && first) { first = false; onSettled(false); }
      if (!ok) { fails++; if (fails >= 3) dropSelf(); }
      refreshConn();
    });
    cl.on('message', onMsg);
  }
  function startConnect(cb) {
    cb = cb || function () {};
    if (anyConn()) { cb(null); return; }
    if (connecting) { connCbs.push(cb); return; }
    connecting = true; setConn('ing');
    connCbs.push(cb);
    ensureLib(function () {
      var pending = BROKERS.length, settled = false;
      BROKERS.forEach(function (url) {
        tryBroker(url, function (okOne) {
          pending--;
          if (okOne && !settled) { settled = true; connecting = false; refreshConn(); }
          if (pending === 0 && !settled) {
            settled = true; connecting = false;
            Object.keys(clients).forEach(function (k) {
              try { clients[k].end(true); } catch (e) {}
              delete clients[k];
            });
            setConn('fail');
            connCbs.splice(0).forEach(function (f) { f(new Error('brokers failed')); });
          }
        });
      });
    }, function () {
      connecting = false; setConn('fail');
      connCbs.splice(0).forEach(function (f) { f(new Error('lib failed')); });
    });
  }
  function pub(topic, obj, qos) {
    try {
      if (!anyConn()) return;
      obj.f = cid;
      obj.mid = cid + ':' + (++pubSeq);
      var s = JSON.stringify(obj);
      for (var k in clients) { try { if (clients[k] && clients[k].connected) clients[k].publish(topic, s, { qos: qos || 0 }); } catch (e) {} }
    } catch (e) {}
  }

  function sb() { return (typeof window.SB !== 'undefined') ? window.SB : null; }
  function announce() {
    if (!room || !isHost) return;
    pub(LB, { t: 'room', c: room, n: oppIn ? 2 : 1, g: playing ? 1 : 0, h: nick || '' }, 0);
    const s = sb(); if (s && s.refreshRoom) s.refreshRoom(room);
  }
  function startHeartbeat() {
    if (hbTimer) clearInterval(hbTimer);
    hbTimer = setInterval(function () {
      if (!room) return;
      announce();
      if (!isHost && !oppIn) pub(RK + room, { t: 'hi', nk: nick || '' }, 1);
      if (playing || oppIn) pub(RK + room, { t: 'ping', n: hooks.historyLen(), h: losHash(), ts: Date.now() }, 0);
    }, 4000);
  }

  function losOf() { return hooks.getMoves(); }
  function losHash() {
    var h = 0, los = losOf();
    for (var i = 0; i < los.length; i++) { h = (h * 31 + los[i][0] * 90 + los[i][1]) % 1000003; }
    return h;
  }

  function onMsg(topic, payload) {
    var m; try { m = JSON.parse(String(payload)); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.f === cid) return;
    if (seenMid(m)) return;
    if (topic === LB) {
      var c = sanitizeCode(m.c);
      if (!c) return;
      if (m.t === 'room') {
        var n = Math.max(1, Math.min(2, m.n | 0)), g = m.g ? 1 : 0;
        lobbyMap[c] = { code: c, players: n, playing: g, ts: Date.now(), h: m.h || '' };
      } else if (m.t === 'gone') { delete lobbyMap[c]; }
      renderLobby();
      return;
    }
    if (room && topic === RK + room) handleRoomMsg(m);
  }

  function handleRoomMsg(m) {
    switch (m.t) {
      case 'hi':
        if (m.sp) return;                       // 观战者握手，不参与分色
        if (isHost) {
          if (oppIn) {
            if (m.f === guestCid) return;      // 同一客人的重复握手，忽略
            pub(RK + room, { t: 'full' }, 1); return;
          }
          oppIn = true;
          guestCid = m.f || '';
          var side = pickRedSide(); applyColors(side);
          oppNick = String(m.nk || '').slice(0, 12);
          pub(RK + room, { t: 'welcome', red: side, pref: pref, nk: nick || '' }, 1);
          beginMatch();
        }
        break;
      case 'welcome':
        if (!isHost && !oppIn) {
          oppIn = true;
          oppNick = String(m.nk || '').slice(0, 12);
          applyColors(m.red === 'guest' ? 'guest' : 'host');
          if (m.pref) pref = m.pref;
          beginMatch();
        }
        break;
      case 'full':
        if (!oppIn) { toastMsg('房间已满'); leaveRoom(true); }
        break;
      case 'mv': {
        oppSeenAt = Date.now();
        if (!playing) return;
        var s = m.s | 0; if (s && s <= seenSeqR) return;
        seenSeqR = s;
        if (Array.isArray(m.los) && m.los.length > hooks.historyLen()) { if (hooks.replay(m.los)) break; }
        if (isSpectator) { if (Array.isArray(m.los)) hooks.replay(m.los); break; }
        if (typeof m.f === 'number' && typeof m.to === 'number') hooks.applyOppMove(m.f, m.to);
        break;
      }
      case 'rs': {
        oppSeenAt = Date.now();
        if (!playing) return;
        if (hooks.isGameOver()) { agreeRematch(); break; }
        var nowr = Date.now();
        if (nowr - lastRsAt > 3000 && askKind !== 'rs') { lastRsAt = nowr; showAsk('rs'); }
        break;
      }
      case 'ro':
        if (playing && isHost) hostNewRound();
        break;
      case 'colors':
        if (!isHost && playing) { applyColors(m.red === 'guest' ? 'guest' : 'host'); hooks.newRound(); }
        break;
      case 'rn':
        toastMsg('对手拒绝了再战');
        break;
      case 'resign':
        oppSeenAt = Date.now();
        if (playing && !hooks.isGameOver()) hooks.onResign(1 - myColor);
        break;
      case 'bye':
        oppSeenAt = 0;
        if (isHost) {
          oppIn = false; playing = false;
          announce(); renderSeats();
          toastMsg('对手离开了，等待新的对手加入');
        } else {
          toastMsg('房主已解散房间');
          leaveRoom(true);
        }
        break;
      case 'chat':
        oppSeenAt = Date.now();
        if (m.m) chatAppend('op', sanitizeText(String(m.m)).slice(0, 80));
        break;
      case 'draw':
        oppSeenAt = Date.now();
        if (playing && !hooks.isGameOver() && askKind !== 'draw') showAsk('draw');
        break;
      case 'dok':
        hooks.onDraw();
        break;
      case 'dno':
        toastMsg('对手拒绝了提和');
        break;
      case 'urq':
        oppSeenAt = Date.now();
        if (playing && !hooks.isGameOver()) {
          var nowu = Date.now();
          if (nowu - lastUrqAt > 3000 && askKind !== 'urq') { lastUrqAt = nowu; showAsk('urq'); }
        }
        break;
      case 'uok':
        oppSeenAt = Date.now();
        if (playing) {
          if (!(Array.isArray(m.los) && hooks.replay(m.los))) hooks.undoApply();
          toastMsg('悔棋完成');
        }
        break;
      case 'uno':
        oppSeenAt = Date.now();
        toastMsg('对手拒绝了悔棋');
        break;
      case 'nick':
        oppNick = String(m.v || '').slice(0, 12); renderSeats();
        break;
      case 'ping':
        oppSeenAt = Date.now();
        if (typeof m.ts === 'number') latencyMs = Date.now() - m.ts;
        checkSync(m);
        break;
      case 'mvsync':
        if (playing && Array.isArray(m.los) &&
          ((m.n | 0) > hooks.historyLen() || ((m.n | 0) === hooks.historyLen() && typeof m.h === 'number' && m.h !== losHash()))) {
          hooks.replay(m.los);
        }
        break;
    }
  }

  function setNick(v) {
    nick = String(v || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 12);
    try { localStorage.setItem('xiangqi_nick_v1', nick); } catch (e) {}
    ['netNickInput', 'netNickInput2'].forEach(function (id) { var inp = $(id); if (inp && inp.value !== nick) inp.value = nick; });
    if (room && anyConn()) pub(RK + room, { t: 'nick', v: nick }, 0);
    renderSeats();
    return nick;
  }
  function nickOfMe() { return nick || '玩家'; }
  function nickOfOpp() { return oppNick || '对手'; }
  function sanitizeText(s) {
    return String(s).replace(/[<>&"']/g, '').replace(/https?:\/\/\S+/g, '[链接]').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  }
  function avatarOf(name) {
    const em = ['🐼','🐯','🦁','🐰','🦊','🐸','🐱','🐶','🦄','🐙'];
    let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 997;
    return em[h % em.length];
  }
  function timeNow() { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  function pickRedSide() {
    if (pref === 'host') return 'host';
    if (pref === 'guest') return 'guest';
    return Math.random() < 0.5 ? 'host' : 'guest';
  }
  function applyColors(side) {
    var iAmRed = (side === 'host') === !!isHost;
    myColor = iAmRed ? 0 : 1;
    return myColor;
  }
  function hostNewRound() {
    if (!room) return;
    var now = Date.now();
    if (now - lastRoundAt < 1000) return;
    lastRoundAt = now;
    var side = pickRedSide(); applyColors(side);
    pub(RK + room, { t: 'colors', red: side }, 1);
    hooks.newRound();
  }
  function agreeRematch() {
    if (isHost) hostNewRound();
    else pub(RK + room, { t: 'ro' }, 1);
  }
  function setPref(v) {
    if (!isHost) return;
    if (v !== 'random' && v !== 'host' && v !== 'guest') return;
    pref = v;
    renderPref();
    if (anyConn() && room) pub(RK + room, { t: 'pref', v: v }, 1);
  }
  function renderPref() {
    try {
      Array.prototype.forEach.call(document.querySelectorAll('.net-pref'), function (b) {
        b.classList.toggle('active', b.getAttribute('data-pref') === pref);
      });
    } catch (e) {}
  }
  function beginMatch() {
    playing = true;
    seenSeqS = 0; seenSeqR = 0;
    const s = sb(); if (s && s.markRoomFull) s.markRoomFull(room);
    hooks.beginMatch();
    closeLobby();
    toastMsg((myColor === 0 ? '🔴 你执红先行' : '⚫ 你执黑后手') + ' · 房间 ' + room);
    announce(); renderSeats();
  }
  function endByResign(loser) { hooks.onResign(loser); }
  function cleanupRoom() {
    room = null; isHost = false; oppIn = false; playing = false;
    myColor = null; isSpectator = false; latencyMs = 0;
    seenSeqS = 0; seenSeqR = 0;
    guestCid = ''; hiSent = false;
    updateBadge();
    try { hooks.onLeave(); } catch (e) {}
  }
  function leaveRoom(silent) {
    try {
      if (room && anyConn()) {
        pub(RK + room, { t: 'bye' }, 1);
        if (isHost) pub(LB, { t: 'gone', c: room }, 1);
      }
      if (room) unsubscribeAll(RK + room);
    } catch (e) {}
    const s = sb(); if (s && s.closeRoom) s.closeRoom(room);
    cleanupRoom(); hideAsk();
    if (!silent) toastMsg('已离开房间');
    showLobbyView(); renderLobby();
  }
  function joinRoom(code, asHost, asSpectator) {
    code = sanitizeCode(code); if (!code) return;
    if (room === code) { toastMsg('已在本房间'); return; }
    if (room) leaveRoom(true);
    if (!anyConn()) { startConnect(function () { joinRoom(code, asHost, asSpectator); }); return; }
    room = code; isHost = !!asHost; isSpectator = !!asSpectator;
    myColor = asHost ? 0 : 1;
    if (isHost && !isSpectator) { const s = sb(); if (s && s.hostRoom) s.hostRoom(code); }
    oppNick = ''; guestCid = ''; hiSent = false;
    if (!asHost) pref = 'random';
    oppIn = false; playing = false; seenSeqS = 0; seenSeqR = 0;
    subscribeAll(RK + room, 1);
    if (isSpectator) {
      oppIn = true; playing = true; myColor = null;
      hooks.beginMatch();
      pub(RK + room, { t: 'hi', nk: nick || '观战', sp: 1 }, 1);
    } else if (!isHost) pub(RK + room, { t: 'hi', nk: nick || '' }, 1);
    announce();
    showRoomView(); renderSeats(); updateBadge(); hideAsk();
    toastMsg(isSpectator ? '已进入房间观战「' + room + '」' : '已进入房间「' + room + '」');
  }
  function createRoom() {
    var code = null, now = Date.now();
    for (var i = 0; i < 30; i++) {
      var c = String(Math.floor(1000 + Math.random() * 9000));
      var r = lobbyMap[c];
      if (!r || now - r.ts > 12000) { code = c; break; }
    }
    if (!code) code = String(Math.floor(1000 + Math.random() * 9000));
    joinRoom(code, true);
  }

  var syncMiss = 0, lastSyncAt = 0;
  function checkSync(m) {
    if (!playing || hooks.isGameOver() || !room) return;
    if (typeof m.n !== 'number') return;
    if ((m.n | 0) === hooks.historyLen() && (typeof m.h !== 'number' || m.h === losHash())) { syncMiss = 0; return; }
    syncMiss++;
    if (syncMiss >= 2 && Date.now() - lastSyncAt > 4000) {
      lastSyncAt = Date.now(); syncMiss = 0;
      pub(RK + room, { t: 'mvsync', los: losOf(), n: hooks.historyLen(), h: losHash() }, 1);
    }
  }
  function afterMyMove() {
    if (!playing || !room) return;
    seenSeqS++;
    pub(RK + room, { t: 'mv', s: seenSeqS, los: losOf(), f: arguments[0], to: arguments[1] }, 1);
  }
  function requestRestart() {
    if (room && playing) { pub(RK + room, { t: 'rs' }, 1); toastMsg('已向对手发送「再来一局」'); }
  }
  var resignArmed = false;
  function doResign() {
    if (isSpectator) return;
    if (!playing || hooks.isGameOver()) return;
    if (!resignArmed) {
      resignArmed = true;
      toastMsg('再点一次「认输」确认投降');
      setTimeout(function () { resignArmed = false; }, 3000);
      return;
    }
    resignArmed = false;
    pub(RK + room, { t: 'resign' }, 1);
    endByResign(myColor);
  }

  function showLobbyView() { var a = $('netLobbyView'), b = $('netRoomView'); if (a) a.style.display = ''; if (b) b.style.display = 'none'; }
  function showRoomView() {
    var a = $('netLobbyView'), b = $('netRoomView'); if (a) a.style.display = 'none'; if (b) b.style.display = '';
    var el = $('netCode'); if (el) el.innerText = room || '----';
    var pr = $('netPrefRow'); if (pr) pr.style.display = isHost ? '' : 'none';
  }
  function renderSeats() {
    var el = $('netSeats'); if (!el) return;
    ['netUndoBtn', 'netDrawBtn', 'netResign', 'netRematchBtn'].forEach(function (id) {
      var b = $(id); if (b) b.style.display = isSpectator ? 'none' : '';
    });
    if (isSpectator) { el.innerText = t('👁 观战模式 · ') + avatarOf(nickOfMe()) + ' ' + nickOfMe() + '\n' + t('延迟: ') + (latencyMs || '-') + ' ms'; return; }
    var myLabel = t(myColor === 0 ? '🔴 先手' : '⚫ 后手');
    var oppLabel = t(myColor === 0 ? '⚫ 后手' : '🔴 先手');
    var st;
    if (!playing) st = t('等待对手加入…');
    else if (hooks.isGameOver()) st = t('对局结束');
    else st = t(hooks.sideToMove() === myColor ? '轮到你' : '等待对手…');
    el.innerText = avatarOf(nickOfMe()) + ' ' + nickOfMe() + ': ' + myLabel + '\n' +
      (oppIn ? avatarOf(nickOfOpp()) + ' ' + nickOfOpp() + ': ' + oppLabel : t('对手: 等待对手加入…')) +
      '\n' + t('状态: ') + st + (oppIn ? '\n' + t('延迟: ') + (latencyMs || '-') + ' ms' : '');
  }
  function renderLobby() {
    var box = $('netList'); if (!box) return;
    var m = $('netMask'); if (!m || !m.classList.contains('show')) return;
    if (room) return;
    var rows = [];
    for (var k in lobbyMap) {
      var r = lobbyMap[k];
      if (Date.now() - r.ts > 12000) { delete lobbyMap[k]; continue; }
      rows.push(r);
    }
    var filter = $('filterWaiting');
    var onlyWait = filter ? filter.checked : true;
    if (onlyWait) rows = rows.filter(function (r) { return !(r.playing || r.players >= 2); });
    rows.sort(function (a, b) { return (a.playing - b.playing) || (a.code < b.code ? -1 : 1); });
    var oc = $('onlineCount'); if (oc) oc.innerText = (typeof __tr === 'function' ? __tr('在线房间 ' + Object.keys(lobbyMap).length) : '在线房间 ' + Object.keys(lobbyMap).length);
    if (!rows.length) { box.innerHTML = '<div class="net-empty">还没有等待中的房间，创建一个吧</div>'; return; }
    box.innerHTML = rows.map(function (r) {
      var full = r.players >= 2 || r.playing;
      return '<div class="net-row"><b class="net-code">' + r.code + '</b>' +
        '<span class="net-meta">' + (r.h ? ('<b style="color:#2c5f92">' + String(r.h).replace(/[<>&]/g, '') + '</b> · ') : '') + r.players + '/2 · ' + (r.playing ? '对局中' : '等待对手') + '</span>' +
        (full ? '<span class="net-badge">已满</span>' : '<button class="net-btn sm pri" data-join="' + r.code + '">进入</button><button class="net-btn sm" data-watch="' + r.code + '">观战</button>') +
        '</div>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('[data-join]'), function (b) {
      b.addEventListener('click', function () { joinRoom(b.getAttribute('data-join'), false); });
    });
    Array.prototype.forEach.call(box.querySelectorAll('[data-watch]'), function (b) {
      b.addEventListener('click', function () { joinRoom(b.getAttribute('data-watch'), false, true); });
    });
  }
  function updateBadge() {
    var b = $('netBadge'); if (b) b.innerText = room ? ('已联机 · ' + room) : '未联机';
    var rb = $('netRoomBadge'); if (rb) rb.innerText = room ? ('房间 ' + room) : '';
    var ctl = $('netRoomCtl'); if (ctl) ctl.style.display = room ? '' : 'none';
  }

  var askKind = null, lastUrqAt = 0, lastRsAt = 0;
  function showAsk(kind) {
    askKind = kind;
    var el = $('netAsk'); if (!el) return;
    var tx = $('netAskText');
    if (tx) tx.innerText = kind === 'urq' ? '对方申请悔棋，同意吗？' : kind === 'draw' ? '对方提议和棋，同意吗？' : '对方想再来一局，同意吗？';
    el.style.display = '';
  }
  function hideAsk() { askKind = null; var el = $('netAsk'); if (el) el.style.display = 'none'; }
  function answerAsk(yes) {
    var kind = askKind; if (!kind || !room) { hideAsk(); return; }
    hideAsk();
    if (kind === 'urq') {
      if (yes) { hooks.undoApply(); pub(RK + room, { t: 'uok', los: losOf() }, 1); }
      else pub(RK + room, { t: 'uno' }, 1);
    } else if (kind === 'draw') {
      if (yes) { pub(RK + room, { t: 'dok' }, 1); hooks.onDraw(); }
      else pub(RK + room, { t: 'dno' }, 1);
    } else {
      if (yes) agreeRematch();
      else pub(RK + room, { t: 'rn' }, 1);
    }
  }
  function chatAppend(who, txt) {
    var box = $('netChatLog'); if (!box) return;
    var line = document.createElement('div');
    line.className = who;
    var name = who === 'me' ? nickOfMe() : nickOfOpp();
    line.innerHTML = '<span class="avatar">' + avatarOf(name) + '</span> ' +
      '<b>' + name.replace(/[<>&"']/g, '') + '</b> <span style="color:#9db4cc;font-size:10px">' + timeNow() + '</span>: ' +
      String(txt).replace(/[<>&"']/g, '');
    box.appendChild(line);
    box.scrollTop = box.scrollHeight;
  }
  function sendChat() {
    if (!room || !anyConn()) { toastMsg('尚未连接'); return; }
    var inp = $('netChatInput'); if (!inp) return;
    var v = sanitizeText(String(inp.value || '')).slice(0, 80);
    if (!v) return;
    inp.value = '';
    chatAppend('me', v);
    pub(RK + room, { t: 'chat', m: v }, 0);
  }
  function requestDraw() {
    if (isSpectator) return;
    if (!room || !playing) return;
    if (hooks.isGameOver()) { toastMsg('本局已结束'); return; }
    pub(RK + room, { t: 'draw' }, 1);
    toastMsg('已发送提和请求，等待对方回应…');
  }
  function requestUndo() {
    if (isSpectator) return;
    if (!room || !playing) return;
    if (hooks.isGameOver()) { toastMsg('本局已结束，请用「再来一局」'); return; }
    var now = Date.now();
    if (now - lastUrqAt < 6000) { toastMsg('申请已发送，等待对方回应…'); return; }
    lastUrqAt = now;
    pub(RK + room, { t: 'urq' }, 1);
    toastMsg('已发送悔棋申请，等待对方回应…');
  }

  function openLobby() {
    var m = $('netMask'); if (!m) return;
    ['netNickInput', 'netNickInput2'].forEach(function (id) { var inp = $(id); if (inp) inp.value = nick; });
    m.classList.add('show');
    startConnect(function (err) {
      if (err) toastMsg('大厅连接失败，请检查网络后重试');
      else if (room && !isHost && !oppIn) pub(RK + room, { t: 'hi', nk: nick || '' }, 1);
    });
    if (room) { showRoomView(); renderSeats(); } else { showLobbyView(); renderLobby(); }
  }
  function closeLobby() { var m = $('netMask'); if (m) m.classList.remove('show'); }

  function boot() {
    var btn = $('netLobbyBtn'); if (btn) btn.addEventListener('click', openLobby);
    var m = $('netMask'); if (m) m.addEventListener('click', function (e) { if (e.target === m) closeLobby(); });
    var x = $('netClose'); if (x) x.addEventListener('click', closeLobby);
    var cr = $('netCreate'); if (cr) cr.addEventListener('click', function () { startConnect(function (err) { if (err) toastMsg('大厅连接失败，请检查网络后重试'); else createRoom(); }); });
    var jb = $('netJoinBtn'); if (jb) jb.addEventListener('click', function () {
      var v = $('netJoinCode') ? $('netJoinCode').value : '';
      if (!sanitizeCode(v)) { toastMsg('房间码是 4 位数字'); return; }
      joinRoom(v, false);
    });
    var rf = $('netRefresh'); if (rf) rf.addEventListener('click', renderLobby);
    var cp = $('netCopy'); if (cp) cp.addEventListener('click', function () {
      try {
        var p = navigator.clipboard && navigator.clipboard.writeText(room || '');
        if (p && typeof p.then === 'function') p.then(function () { toastMsg('已复制房间码'); }, function () {});
        else toastMsg('已复制房间码');
      } catch (e) {}
    });
    var rs = $('netResign'); if (rs) rs.addEventListener('click', doResign);
    var lv = $('netLeave'); if (lv) lv.addEventListener('click', function () { leaveRoom(false); });
    var ub = $('netUndoBtn'); if (ub) ub.addEventListener('click', requestUndo);
    var db = $('netDrawBtn'); if (db) db.addEventListener('click', requestDraw);
    var rb2 = $('netRematchBtn'); if (rb2) rb2.addEventListener('click', requestRestart);
    var iv = $('netInvite'); if (iv) iv.addEventListener('click', function () {
      var link = location.origin + location.pathname + '?room=' + (room || '');
      var text = room ? link : '房间码待生成';
      try {
        var p = navigator.clipboard && navigator.clipboard.writeText(text);
        if (p && typeof p.then === 'function') p.then(function () { toastMsg('已复制邀请链接'); }, function () { toastMsg('邀请链接: ' + text); });
        else toastMsg('已复制邀请链接');
      } catch (e) { toastMsg('邀请链接: ' + text); }
    });
    var fw = $('filterWaiting'); if (fw) fw.addEventListener('change', renderLobby);
    Array.prototype.forEach.call(document.querySelectorAll('[data-q]'), function (b) {
      b.addEventListener('click', function () {
        var inp = $('netChatInput'); if (inp) inp.value = b.getAttribute('data-q');
        sendChat();
      });
    });
    var ay = $('netAskYes'); if (ay) ay.addEventListener('click', function () { answerAsk(true); });
    var an = $('netAskNo'); if (an) an.addEventListener('click', function () { answerAsk(false); });
    Array.prototype.forEach.call(document.querySelectorAll('.net-pref'), function (b) {
      b.addEventListener('click', function () { setPref(b.getAttribute('data-pref')); });
    });
    ['netNickInput', 'netNickInput2'].forEach(function (id) {
      var inp = $(id); if (!inp) return;
      inp.value = nick;
      inp.addEventListener('input', function () { setNick(inp.value); });
      inp.addEventListener('blur', function () { setNick(inp.value); });
    });
    var cs = $('netChatSend'); if (cs) cs.addEventListener('click', sendChat);
    var ci = $('netChatInput'); if (ci) ci.addEventListener('keydown', function (e) { if (e.key === 'Enter') sendChat(); });
    uiTimer = setInterval(function () { renderLobby(); if (playing && oppIn) renderSeats(); }, 1000);
    startHeartbeat();
    setConn('off');
    window.addEventListener('beforeunload', function () { try { leaveRoom(true); } catch (e) {} });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  return {
    bind: function (h) { for (var k in h) hooks[k] = h[k]; },
    online: function () { return !!room; },
    myColor: function () { return myColor; },
    afterMyMove: afterMyMove,
    requestUndo: requestUndo,
    requestDraw: requestDraw,
    isSpectator: function () { return isSpectator; },
    requestRestart: requestRestart,
    latency: function () { return latencyMs; },
    openLobby: openLobby,
    joinRoom: joinRoom,
    leaveRoom: leaveRoom,
    _dbg: function () { return { room: room, isHost: isHost, oppIn: oppIn, playing: playing, myColor: myColor, nick: nick, oppNick: oppNick, conn: anyConn(), brokers: connNames(), clients: Object.keys(clients).length }; }
  };
})();
