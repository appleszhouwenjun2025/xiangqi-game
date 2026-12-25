/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

/* ============================== 云端 BaaS（Supabase，可选） ============================== */
var SB = (function () {
  const LS_CFG = 'xq_sb_v1', LS_UID = 'xq_uid_v1';
  // 预填 Project URL 与 publishable 公钥（公钥公开可暴露；secret 绝不进前端）
  const DEFAULT_URL = 'https://jhtwkwcfcjpgxnmymsqx.supabase.co';
  const DEFAULT_KEY = 'sb_publishable_3yW252pTmZFzDJfm-56A5A_MjCowymf';
  let client = null, libLoading = null;

  function readCfg() {
    let c = {};
    try { c = JSON.parse(localStorage.getItem(LS_CFG) || '{}'); } catch (e) { c = {}; }
    if (!c.url) c.url = DEFAULT_URL;
    if (!c.key) c.key = DEFAULT_KEY;
    return c;
  }
  function writeCfg(c) { try { localStorage.setItem(LS_CFG, JSON.stringify(c)); } catch (e) {} }
  function uid() {
    let u = localStorage.getItem(LS_UID);
    if (!u) { u = 'u-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); try { localStorage.setItem(LS_UID, u); } catch (e) {} }
    return u;
  }
  function nick() { return localStorage.getItem('xiangqi_nick_v1') || '玩家'; }
  function configured() { const c = readCfg(); return !!(c.url && c.key); }

  function loadLib(cb) {
    if (window.supabase) return cb(null);
    if (libLoading) { libLoading.push(cb); return; }
    libLoading = [cb];
    const s = document.createElement('script');
    s.src = 'https://fastly.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
    s.onload = () => { const q = libLoading || []; libLoading = null; q.forEach(f => f(null)); };
    s.onerror = () => { libLoading = null; cb(new Error('Supabase 库加载失败')); };
    document.head.appendChild(s);
  }
  function getClient(cb) {
    if (!configured()) return cb(new Error('未配置云端'));
    if (client) return cb(null, client);
    loadLib(err => {
      if (err) return cb(err);
      try {
        const c = readCfg();
        client = window.supabase.createClient(c.url, c.key);
        cb(null, client);
      } catch (e) { cb(e); }
    });
  }

  // 上传战绩 / 最近棋谱
  function cloudPush() {
    getClient((err, sb) => {
      if (err) { status(err.message); return; }
      const stats = (window.XQ && window.XQ.stats) || {};
      sb.from('profiles').upsert({
        id: uid(), nickname: nick(),
        stats: { win: stats.win || 0, lose: stats.lose || 0, draw: stats.draw || 0, streak: stats.streak || 0, bestStreak: stats.bestStreak || 0, byMode: stats.byMode || {} },
        recent: stats.recent || [], updated_at: new Date().toISOString()
      }).then(r => {
        if (r.error) status('上传失败：' + r.error.message);
        else status('☁️ 战绩已上传');
      });
    });
  }

  // 下载战绩（合并到本地）
  function cloudPull() {
    getClient((err, sb) => {
      if (err) { status(err.message); return; }
      sb.from('profiles').select('stats, recent').eq('id', uid()).maybeSingle().then(r => {
        if (r.error) { status('下载失败：' + r.error.message); return; }
        if (!r.data) { status('云端无存档'); return; }
        if (window.XQ && window.XQ.stats) {
          Object.assign(window.XQ.stats, r.data.stats || {});
          if (Array.isArray(r.data.recent)) window.XQ.stats.recent = r.data.recent;
          try { localStorage.setItem('xq_stats_v1', JSON.stringify(window.XQ.stats)); } catch (e) {}
          window.XQ.refreshRecentList && window.XQ.refreshRecentList();
        }
        status('⬇️ 战绩已同步到本地');
      });
    });
  }

  // 创建分享卡片，返回分享 id
  function shareCreate(payload, cb) {
    getClient((err, sb) => {
      if (err) return cb(err);
      const me = currentUser();
      sb.from('shares').insert({
        account_id: me ? me.id : null,
        result: payload.result || '', moves: payload.moves || 0,
        duration: payload.duration || '', note: payload.note || '', payload: payload
      }).then(r => {
        if (r.error) return cb(r.error);
        cb(null, r.data && r.data[0] ? r.data[0].id : null);
      });
    });
  }

  // 房间 presence：加入 / 离开 / 观战人数 / 房主观战开关（RPC 续座保留座位）
  function roomJoin(code, role, cb) {
    getClient((err, sb) => {
      if (err) return cb && cb(err);
      sb.rpc('claim_seat', { p_code: code, p_client: uid(), p_nick: nick(), p_role: role, p_hold_sec: 90 })
        .then(r => {
          if (!r.error) return cb && cb(null);
          sb.from('room_members').upsert({ code, client_id: uid(), role, nickname: nick(), last_seen: new Date().toISOString() })
            .then(u => cb && (u.error ? cb(u.error) : cb(null)));
        });
    });
  }
  function roomLeave(code) {
    getClient((err, sb) => {
      if (err) return;
      sb.from('room_members').delete().eq('code', code).eq('client_id', uid()).then(() => {});
    });
  }
  function spectatorCount(code, cb) {
    getClient((err, sb) => {
      if (err) return cb(0);
      sb.from('room_members').select('client_id', { count: 'exact', head: true })
        .eq('code', code).eq('role', 'spectator')
        .then(r => cb(r.error ? 0 : (r.count || 0)));
    });
  }
  function setAllowSpectators(code, allow) {
    getClient((err, sb) => {
      if (err) return;
      sb.from('rooms').update({ allow_spectators: allow, expires_at: new Date(Date.now() + 30000).toISOString() }).eq('code', code).then(() => {});
    });
  }

  // ---------- 大厅房间镜像：把房主段位 / 评分 / 座位状态写入 rooms.state，供 match_player 排序 ----------
  function localTier() {
    try {
      const E = window.XQ; if (!E || !E.stats) return '';
      const s = E.stats, tot = (s.win || 0) + (s.lose || 0) + (s.draw || 0), rate = tot ? (s.win || 0) / tot : 0;
      if (tot < 5) return '入门';
      if (rate < 0.35) return '初级';
      if (rate < 0.5) return '中级';
      if (rate < 0.65) return '高级';
      if (tot >= 30) return '特级大师';
      return '大师';
    } catch (e) { return ''; }
  }
  function roomState(sb, cb) {
    const tier = localTier();
    if (!currentUser()) return cb({ tier, rating: 1200, seats: 'open' });
    sb.from('accounts').select('rating').eq('id', currentUser().id).maybeSingle()
      .then(r => cb({ tier, rating: (r.data && r.data.rating) || 1200, seats: 'open' }))
      .catch(() => cb({ tier, rating: 1200, seats: 'open' }));
  }
  function hostRoom(code) {
    getClient((err, sb) => {
      if (err) return;
      roomState(sb, meta => {
        sb.from('rooms').upsert({
          code, host_id: uid(), host_nick: nick(), allow_spectators: true,
          state: meta, expires_at: new Date(Date.now() + 60000).toISOString()
        }, { onConflict: 'code' })
          .then(r => { if (r.error) status('开房同步失败：' + r.error.message); });
      });
    });
  }
  function refreshRoom(code) {
    getClient((err, sb) => {
      if (err) return;
      roomState(sb, meta => {
        sb.from('rooms').update({ state: meta, expires_at: new Date(Date.now() + 60000).toISOString() }).eq('code', code).then(() => {});
      });
    });
  }
  function markRoomFull(code) {
    getClient((err, sb) => {
      if (err) return;
      sb.from('rooms').update({ state: { seats: 'full' }, expires_at: new Date(Date.now() + 30000).toISOString() }).eq('code', code).then(() => {});
    });
  }
  function closeRoom(code) {
    getClient((err, sb) => {
      if (err) return;
      sb.from('rooms').delete().eq('code', code).eq('host_id', uid()).then(() => {});
    });
  }

  // ---------- v2：账号 / 积分 / 排行 / 收藏 ----------
  function currentUser() { try { return client && client.auth ? client.auth.currentUser() : null; } catch (e) { return null; } }
  function isAuthed() { return !!currentUser(); }

  function _onAuth(cb) {
    getClient((err, sb) => {
      if (err) return cb(err);
      try {
        sb.auth.onAuthStateChange(() => { try { window.dispatchEvent(new CustomEvent('xq-auth')); } catch (e) {} });
      } catch (e) {}
      cb(null, sb);
    });
  }

  function signIn(email, pw, cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      sb.auth.signInWithPassword({ email, password: pw }).then(r => cb(r.error));
    });
  }
  function signUp(email, pw, cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      sb.auth.signUp({ email, password: pw }).then(r => cb(r.error, r.data && r.data.user));
    });
  }
  function signInOAuth(provider, cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      const http = location.protocol && location.protocol.indexOf('http') === 0;
      const redirectTo = http ? location.origin + location.pathname : undefined;
      sb.auth.signInWithOAuth({ provider, options: redirectTo ? { redirectTo } : {} }).then(r => cb(r.error));
    });
  }
  function signOut(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      sb.auth.signOut().then(() => cb(null));
    });
  }
  function getAccount(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      const u = currentUser();
      if (!u) return cb(null, null);
      sb.from('accounts').select('nickname,rating,wins,losses,draws,streak,best_streak,games_played').eq('id', u.id).maybeSingle()
        .then(r => cb(r.error, r.data));
    });
  }
  // 提交一局：result win|loss|draw；mode ai|online|local
  function submitGame(opts) {
    _onAuth((err, sb) => {
      if (err || !currentUser()) return;
      sb.rpc('submit_game', {
        p_result: opts.result,
        p_mode: opts.mode || 'ai',
        p_difficulty: opts.difficulty || null,
        p_moves: opts.moves || [],
        p_opening: opts.opening || null,
        p_duration_sec: opts.duration || null,
        p_opponent_rating: opts.opponentRating || null
      }).then(r => {
        if (r.error) { enqueuePending('game', opts); status('计分已暂存，联网后补传'); }
        else status('☁️ 战绩已计入积分');
      }).catch(() => { enqueuePending('game', opts); });
    });
  }
  function leaderboard(cb) {
    getClient((err, sb) => {
      if (err) return cb(err);
      sb.rpc('leaderboard', { p_limit: 20 }).then(r => {
        if (!r.error && r.data && r.data.length) return cb(null, r.data);
        // 兜底：登录账号榜为空时，合并匿名 profiles 里的本地战绩上榜
        sb.from('profiles').select('nickname, stats').limit(50).then(pr => {
          if (pr.error) return cb(r.error || pr.error, []);
          const rows = (pr.data || []).map(p => {
            const s = p.stats || {};
            return { nickname: p.nickname || '玩家', rating: 1200,
              wins: s.win || 0, losses: s.lose || 0, draws: s.draw || 0 };
          }).sort((a, b) => (b.wins - a.wins) || (b.draws - a.draws) || (b.losses - a.losses));
          cb(null, rows);
        });
      });
    });
  }
  function saveCollection(payload, cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      if (!currentUser()) return cb(new Error('请先登录'));
      sb.from('collections').insert({ account_id: currentUser().id, saved_fen: payload.fen || null, note: payload.note || null })
        .then(r => cb(r.error));
    });
  }
  function listPuzzles(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      sb.from('puzzles').select('id,title,fen,solution,level,category').order('level').limit(30)
        .then(r => cb(r.error, r.data || []));
    });
  }
  // 我的云端棋谱
  function listGames(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      if (!currentUser()) return cb(null, []);
      sb.from('games').select('id,result,mode,difficulty,moves,opening,duration_sec,created_at')
        .order('created_at', { ascending: false }).limit(50)
        .then(r => cb(r.error, r.data || []));
    });
  }
  // 我的收藏局面
  function listCollections(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      if (!currentUser()) return cb(null, []);
      sb.from('collections').select('id,puzzle_id,saved_fen,note,created_at')
        .order('created_at', { ascending: false }).limit(50)
        .then(r => cb(r.error, r.data || []));
    });
  }
  // 未完成局云草稿（每账号一条，upsert）
  function saveDraft(fen, moves, side, cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      if (!currentUser()) return cb(null);
      const payload = { account_id: currentUser().id, fen, moves, side, updated_at: new Date().toISOString() };
      sb.from('drafts').upsert(payload, { onConflict: 'account_id' })
        .then(r => cb(r.error));
    });
  }
  function loadDraft(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      if (!currentUser()) return cb(null, null);
      sb.from('drafts').select('fen,moves,side,updated_at').maybeSingle()
        .then(r => cb(r.error, r.data || null));
    });
  }
  function clearDraft(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      if (!currentUser()) return cb(null);
      sb.from('drafts').delete().eq('account_id', currentUser().id)
        .then(r => cb(r.error));
    });
  }
  // 公告
  function listAnnouncements(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      sb.from('announcements').select('title,body,published_at').eq('active', true)
        .order('published_at', { ascending: false }).limit(10)
        .then(r => cb(r.error, r.data || []));
    });
  }
  // 分享回看
  function getShare(id, cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      sb.from('shares').select('*').eq('id', id).maybeSingle()
        .then(r => cb(r.error, r.data));
    });
  }
  // Realtime 房间成员订阅（观战人数互备，失败仍走轮询）
  let realtimeChan = null;
  function watchRoom(code, cb) {
    unwatchRoom();
    _onAuth((err, sb) => {
      if (err) return;
      try {
        realtimeChan = sb.channel('room-' + code)
          .on('postgres_changes', { event: '*', table: 'room_members', filter: 'code=eq.' + code }, () => cb && cb())
          .subscribe();
      } catch (e) {}
    });
  }
  function unwatchRoom() {
    try { if (realtimeChan) { realtimeChan.unsubscribe(); realtimeChan = null; } } catch (e) {}
  }
  // 偏好云同步：登录后把本地偏好（密度 / 棋盘尺寸 / 走子模式 / 解说 / 语言）上传到 accounts.prefs
  function savePreferences(prefs, cb) {
    _onAuth((err, sb) => {
      if (err) return cb && cb(err);
      if (!currentUser()) return cb && cb(new Error('请先登录'));
      sb.rpc('save_preferences', { p_prefs: prefsSafe(prefs) })
        .then(r => { if (r.error) { enqueuePending('prefs', prefs); } cb && cb(r.error); })
        .catch(e => { enqueuePending('prefs', prefs); cb && cb(e); });
    });
  }
  function loadPreferences(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err, null);
      if (!currentUser()) return cb(null, null);
      sb.from('accounts').select('prefs').eq('id', currentUser().id).maybeSingle()
        .then(r => cb(r.error, (r.data && r.data.prefs) || null))
        .catch(e => cb(e, null));
    });
  }
  function prefsSafe(p) {
    const out = {};
    ['density', 'boardSize', 'moveMode', 'commentary', 'lang'].forEach(k => { if (p && p[k] !== undefined) out[k] = p[k]; });
    return out;
  }

  function exportMyData(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      sb.rpc('export_my_data').then(r => cb(r.error, r.data));
    });
  }
  function deleteMyData(cb) {
    _onAuth((err, sb) => {
      if (err) return cb(err);
      sb.rpc('delete_my_data').then(r => cb(r.error));
    });
  }
  function matchPlayer(rating, tier, cb) {
    // 兼容旧调用：第二参为回调时视为未传段位；RPC 按段位优先、评分接近排序
    if (typeof tier === 'function') { cb = tier; tier = ''; }
    _onAuth((err, sb) => {
      if (err) return cb(err, null);
      sb.rpc('match_player', { p_rating: rating || 1200, p_tier: tier || '' })
        .then(r => { if (r.error) return cb(r.error, null); const rows = r.data || []; cb(null, rows[0] || null); })
        .catch(e => cb(e, null));
    });
  }

  function status(msg) {
    const el = document.getElementById('sbStatus');
    if (el) el.textContent = msg;
  }

  // ---- 离线补传队列：失败的战绩 / 偏好先入本地队列，联网 / 登录后重试 ----
  const QKEY = 'xq-pending-queue';
  function readQueue() { try { return JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch (e) { return []; } }
  function writeQueue(q) { try { localStorage.setItem(QKEY, JSON.stringify(q.slice(-20))); } catch (e) {} }
  function enqueuePending(type, payload) { const q = readQueue(); q.push({ type, payload, at: Date.now() }); writeQueue(q); }
  function flushPending() {
    const q = readQueue(); if (!q.length) return;
    getClient((err, sb) => {
      if (err || !currentUser()) return;
      let left = [], pending = q.length;
      const done = () => { writeQueue(left); };
      q.forEach(item => {
        if (item.type === 'game') {
          sb.rpc('submit_game', {
            p_result: item.payload.result, p_mode: item.payload.mode || 'ai',
            p_difficulty: item.payload.difficulty || null, p_moves: item.payload.moves || [],
            p_opening: item.payload.opening || null, p_duration_sec: item.payload.duration || null,
            p_opponent_rating: item.payload.opponentRating || null
          }).then(r => { if (r.error) left.push(item); if (--pending === 0) done(); })
            .catch(() => { left.push(item); if (--pending === 0) done(); });
        } else if (item.type === 'prefs') {
          sb.rpc('save_preferences', { p_prefs: prefsSafe(item.payload) })
            .then(r => { if (r.error) left.push(item); if (--pending === 0) done(); })
            .catch(() => { left.push(item); if (--pending === 0) done(); });
        } else { if (--pending === 0) done(); }
      });
    });
  }
  function pendingCount() { return readQueue().length; }

  function refreshBadge() { status(configured() ? '已配置' : '未配置'); }

  return { configured, cloudPush, cloudPull, shareCreate, roomJoin, roomLeave, spectatorCount, setAllowSpectators, hostRoom, refreshRoom, markRoomFull, closeRoom, refreshBadge, uid,
    isAuthed, signIn, signUp, signInOAuth, signOut, getAccount, submitGame, leaderboard,
    saveCollection, listPuzzles, exportMyData, deleteMyData,
    listGames, listCollections, listAnnouncements, getShare, watchRoom, unwatchRoom,
    saveDraft, loadDraft, clearDraft, matchPlayer, savePreferences, loadPreferences,
    flushPending, pendingCount };
})();

// 配置面板绑定
(function () {
  if (typeof window.SB === 'undefined') return;
  const $ = id => document.getElementById(id);
  // 恢复联网后补传暂存的战绩 / 偏好
  window.addEventListener('online', () => { try { SB.flushPending(); } catch (e) {} });
  const push = $('sbPush'), pull = $('sbPull');
  if (push) push.addEventListener('click', () => SB.cloudPush());
  if (pull) pull.addEventListener('click', () => SB.cloudPull());

  // ---------- v2 账号 / 排行 / 收藏 / 数据 ----------
  const accBox = $('sbAccount'), rankBox = $('sbRankList'), logoutBtn = $('sbLogout');
  function refreshAccount() {
    if (!SB.isAuthed()) {
      if (accBox) accBox.innerHTML = '<span style="color:#8aa7c4">' + (typeof __tr === 'function' ? __tr('未登录：战绩仅存本地；登录后计入积分与排行') : '未登录：战绩仅存本地；登录后计入积分与排行') + '</span>';
      if (logoutBtn) logoutBtn.style.display = 'none';
      return;
    }
    SB.getAccount((err, acc) => {
      if (err) { if (accBox) accBox.textContent = '账号信息读取失败：' + err.message; return; }
      const a = acc || {};
      const name = a.nickname || '已登录玩家';
      const total = (a.wins || 0) + (a.losses || 0) + (a.draws || 0);
      const rate = total ? Math.round((a.wins || 0) * 100 / total) : 0;
      if (accBox) accBox.innerHTML =
        `<b>${name}</b> · 评分 ${a.rating ?? 1200}<br>` +
        `胜 ${a.wins || 0} · 负 ${a.losses || 0} · 和 ${a.draws || 0} · 胜率 ${rate}%<br>` +
        `当前连胜 ${a.streak || 0} · 最佳连胜 ${a.best_streak || 0} · 共 ${a.games_played || 0} 局` +
        `<span id="modeBreak"></span>`;
      if (logoutBtn) logoutBtn.style.display = '';
      loadRemoteDraft();
      // 按模式细分战绩
      SB.listGames((gErr, rows) => {
        if (gErr || !rows) return;
        const box = $('modeBreak'); if (!box) return;
        const stat = { ai: [0, 0, 0], online: [0, 0, 0], local: [0, 0, 0] };
        rows.forEach(g => { const s = stat[g.mode] || stat.ai; const k = g.result === 'win' ? 0 : g.result === 'draw' ? 2 : 1; if (s[k] != null) s[k]++; });
        const labels = { ai: '人机', online: '联机', local: '本地' };
        box.innerHTML = '<br>' + Object.keys(stat).map(k => `${labels[k]} ${stat[k][0]}胜${stat[k][1]}负${stat[k][2]}和`).join(' · ');
      });
    });
  }
  // 云端草稿：登录后检测未完成局，对局中定时保存，终局/新局自动清草稿
  let draftChecked = false, lastDraftLen = -1;
  function loadRemoteDraft() {
    if (draftChecked) return; draftChecked = true;
    SB.loadDraft((err, d) => {
      if (err || !d || !Array.isArray(d.moves) || !d.moves.length) return;
      try {
        if (window.confirm('检测到未完成对局（' + d.moves.length + ' 手），是否继续？')) {
          XQ.replayMoves(d.moves);
          if (typeof d.side === 'number') XQ.setPlayerSide(d.side);
          XQ.appendLog('☁️ 已载入云端草稿');
          lastDraftLen = d.moves.length;
        }
      } catch (e) {}
    });
  }
  setInterval(() => {
    if (!SB.isAuthed() || !window.XQ) return;
    const los = XQ.historyMoves || [];
    const over = XQ.onlineOver || (XQ.board && XQ.board.winnerSq >= 0);
    if (over || !los.length) {
      if (lastDraftLen !== 0) { lastDraftLen = 0; SB.clearDraft(() => {}); }
      return;
    }
    if (XQ.netOn && XQ.netOn()) return;
    if (lastDraftLen === los.length) return;
    lastDraftLen = los.length;
    SB.saveDraft(null, los, XQ.playerSide, () => {});
  }, 5000);
  function rankList() {
    SB.leaderboard((err, rows) => {
      if (!rankBox) return;
      if (err) { rankBox.style.display = ''; rankBox.innerHTML = '<div style="color:#c98a8a">排行读取失败：' + err.message + '</div>'; return; }
      if (!rows || !rows.length) { rankBox.style.display = ''; rankBox.innerHTML = '<div style="color:#8aa7c4">暂无排行，登录后参与对局即可上榜</div>'; return; }
      rankBox.style.display = '';
      rankBox.innerHTML = rows.map((r, i) =>
        `<div><b>${i + 1}.</b> ${r.nickname || '玩家'} · ${r.rating} 分 · ${r.wins || 0}胜${r.losses || 0}负${r.draws || 0}和</div>`
      ).join('');
    });
  }
  const email = $('sbEmail'), pw = $('sbPw');
  function authMsg(err) {
    const m = (err && (err.message || err.error_description)) || '';
    const c = err && (err.code || '');
    if (/already registered|email_already_exists/i.test(m) || c === 'email_already_exists')
      return '该邮箱已注册；若是用 GitHub 登录的，请直接点「GitHub 登录」';
    if (/invalid login credentials/i.test(m) || c === 'invalid_credentials')
      return '邮箱或密码不正确；若当初用 GitHub 注册，请改用「GitHub 登录」';
    if (/email not confirmed|email_not_confirmed/i.test(m))
      return '邮箱尚未确认，请查收确认邮件后再登录';
    if (/weak password|password too short|at least 6/i.test(m))
      return '密码太短，至少 6 位';
    return m || '操作失败';
  }
  function credsValid(e, p) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { window.XQ && XQ.appendLog('请输入正确的邮箱地址'); return false; }
    if (p.length < 6) { window.XQ && XQ.appendLog('密码至少 6 位'); return false; }
    return true;
  }
  if ($('sbLogin')) $('sbLogin').addEventListener('click', () => {
    const e = (email.value || '').trim(), p = pw.value || '';
    if (!credsValid(e, p)) return;
    SB.signIn(e, p, err => {
      if (err) { window.XQ && XQ.appendLog('登录失败：' + authMsg(err)); return; }
      window.XQ && XQ.appendLog('✅ 登录成功'); refreshAccount();
      try { SB.flushPending(); } catch (e) {}
    });
  });
  if ($('sbSignup')) $('sbSignup').addEventListener('click', () => {
    const e = (email.value || '').trim(), p = pw.value || '';
    if (!credsValid(e, p)) return;
    SB.signUp(e, p, (err, user) => {
      if (err) { window.XQ && XQ.appendLog('注册失败：' + authMsg(err)); return; }
      window.XQ && XQ.appendLog(user ? '✅ 注册成功，已自动登录' : '✅ 注册成功，请按邮件提示确认后登录');
      refreshAccount();
    });
  });
  if ($('sbGithub')) $('sbGithub').addEventListener('click', () => {
    SB.signInOAuth('github', err => {
      if (err) { window.XQ && XQ.appendLog('GitHub 登录失败：' + err.message); return; }
    });
  });
  if (logoutBtn) logoutBtn.addEventListener('click', () => SB.signOut(() => { refreshAccount(); if (rankBox) rankBox.style.display = 'none'; }));
  if ($('sbRank')) $('sbRank').addEventListener('click', rankList);
  if ($('sbCollect')) $('sbCollect').addEventListener('click', () => {
    if (!SB.isAuthed()) { window.XQ && XQ.appendLog('请先登录再收藏局面'); return; }
    const los = (window.XQ && window.XQ.historyMoves) || [];
    SB.saveCollection({ fen: null, note: JSON.stringify({ moves: los, at: new Date().toISOString() }) }, err => {
      window.XQ && XQ.appendLog(err ? '收藏失败：' + err.message : '⭐ 已收藏当前局面');
    });
  });
  if ($('sbExport')) $('sbExport').addEventListener('click', () => {
    SB.exportMyData((err, data) => {
      if (err) { window.XQ && XQ.appendLog('导出失败：' + err.message); return; }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'xiangqi-my-data.json'; a.click();
      URL.revokeObjectURL(a.href);
      window.XQ && XQ.appendLog('📤 个人数据已导出');
    });
  });
  if ($('sbDelete')) $('sbDelete').addEventListener('click', () => {
    if (!confirm('确定注销账号并删除云端个人数据？此操作不可恢复。')) return;
    if (!confirm('再次确认：将删除你的战绩、收藏与账号档案。')) return;
    SB.deleteMyData(err => {
      if (err) { window.XQ && XQ.appendLog('注销失败：' + err.message); return; }
      SB.signOut(() => { refreshAccount(); window.XQ && XQ.appendLog('🗑 已注销并清除云端数据'); });
    });
  });
  // ---------- 云端棋谱 / 收藏 / 题库 / 公告 ----------
  const cloudList = $('cloudList');
  const label = { win: '✅ 胜', loss: '❎ 负', lose: '❎ 负', draw: '🤝 和' };
  function showCloud(html) { if (cloudList) { cloudList.style.display = ''; cloudList.innerHTML = html; } }
  function fmtTime(t) { try { return new Date(t).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return t || ''; } }

  /* 长列表真虚拟滚动：只渲染可视区行，DOM 规模与数据量解耦 */
  function batchMount(box, rows, renderRow, bindRow) {
    if (box && window.VList) { window.VList.mount(box, rows || [], renderRow, bindRow); return; }
    // 兜底：VList 不可用时一次性渲染（仅极端降级场景）
    box.innerHTML = '';
    (rows || []).forEach((r, i) => {
      const el = renderRow(r, i);
      box.appendChild(el);
      if (bindRow) bindRow(el, r, i);
    });
  }
  function rowEl(kind, i, html) {
    const d = document.createElement('div');
    d.dataset.kind = kind; d.dataset.i = i;
    d.innerHTML = html;
    return d;
  }

  function loadGames() {
    SB.listGames((err, rows) => {
      if (err) return showCloud('<div style="color:#c98a8a">读取失败：' + err.message + '</div>');
      if (!rows.length) return showCloud('<div style="color:#8aa7c4">暂无云端对局，登录后对局会自动存档</div>');
      batchMount(cloudList, rows,
        (g, i) => rowEl('game', i, `<b>${label[g.result] || g.result}</b> ${g.mode}${g.difficulty ? ' · ' + g.difficulty : ''} · ${(g.moves || []).length}手 · ${fmtTime(g.created_at)}`),
        (el, g) => el.addEventListener('click', () => {
          if (g && Array.isArray(g.moves) && g.moves.length) { window.XQ.replayMoves(g.moves); window.XQ.appendLog('📂 已载入云端对局（只读复盘）'); }
        }));
    });
  }
  function loadCollections() {
    SB.listCollections((err, rows) => {
      if (err) return showCloud('<div style="color:#c98a8a">读取失败：' + err.message + '</div>');
      if (!rows.length) return showCloud('<div style="color:#8aa7c4">暂无收藏局面</div>');
      batchMount(cloudList, rows,
        (c, i) => {
          let moves = null, at = '';
          try { const n = JSON.parse(c.note || 'null'); if (n) { moves = n.moves; at = n.at || ''; } } catch (e) {}
          return rowEl('col', i, `⭐ 收藏 · ${moves ? moves.length + '手' : '局面'}${at ? ' · ' + fmtTime(at) : ''}`);
        },
        (el, c) => el.addEventListener('click', () => {
          let moves = null;
          try { const n = JSON.parse(c.note || 'null'); if (n) moves = n.moves; } catch (e) {}
          if (moves && moves.length) { window.XQ.replayMoves(moves); window.XQ.appendLog('⭐ 已载入收藏局面'); }
          else if (c.saved_fen) { window.XQ.loadFEN(c.saved_fen); window.XQ.appendLog('⭐ 已载入收藏局面'); }
        }));
    });
  }
  const LOCAL_PUZZLES = [
    { title: '入门·车胜单将', category: '残局', level: 1, fen: '9/9/9/9/9/9/4k4/9/9/3K3R1 w - - 0 1' },
    { title: '简单·车控中路', category: '残局', level: 2, fen: '9/9/9/9/9/4k4/9/9/3K4R/9 w - - 0 1' },
    { title: '进阶·马兵配合', category: '残局', level: 3, fen: '9/9/9/9/3p4/9/4k4/9/3K4N/9 w - - 0 1' }
  ];
  function renderPuzzles(rows, fromCloud) {
    batchMount(cloudList, rows,
      (p, i) => rowEl('puz', i, `${fromCloud ? '' : '🖥 '}<b>${p.title || '杀题'}</b> ${p.category || ''} · ${p.level ? '难度 ' + p.level : ''}`),
      (el, p) => el.addEventListener('click', () => {
        if (p && p.fen) { window.XQ.loadFEN(p.fen); window.XQ.appendLog('🧩 ' + (p.title || '杀题')); }
      }));
    if (!fromCloud) {
      const note = document.createElement('div');
      note.style.cssText = 'color:#8aa7c4;margin-top:6px';
      note.textContent = '云端题库为空，以上为本地兜底习题';
      cloudList.appendChild(note);
    }
  }
  function loadPuzzles() {
    SB.listPuzzles((err, rows) => {
      if (err || !rows.length) return renderPuzzles(LOCAL_PUZZLES, false);
      renderPuzzles(rows, true);
    });
  }
  function loadAnnouncements() {
    SB.listAnnouncements((err, rows) => {
      if (err) return showCloud('<div style="color:#c98a8a">读取失败：' + err.message + '</div>');
      if (!rows.length) return showCloud('<div><b>📢 欢迎使用中国象棋</b><br><span style="color:#5b7ea6">支持人机分级对弈、联机大厅、云端战绩与复盘打谱。</span></div>');
      showCloud(rows.map(a => `<div><b>📢 ${a.title}</b><br><span style="color:#5b7ea6">${a.body || ''}</span></div>`).join(''));
    });
  }
  if ($('cloudGamesBtn')) $('cloudGamesBtn').addEventListener('click', loadGames);
  if ($('collectBtn')) $('collectBtn').addEventListener('click', loadCollections);
  if ($('puzzleListBtn')) $('puzzleListBtn').addEventListener('click', loadPuzzles);
  if ($('announceBtn')) $('announceBtn').addEventListener('click', loadAnnouncements);

  // 分享链接回看：?share=<id>
  try {
    const shareId = new URLSearchParams(location.search).get('share');
    if (shareId) SB.getShare(shareId, (err, row) => {
      if (err || !row) { window.XQ && XQ.appendLog('分享对局不存在或已删除'); return; }
      const los = (row.payload && row.payload.los) || row.los || [];
      if (los.length) { window.XQ.replayMoves(los); window.XQ.appendLog('🔗 已通过分享链接载入对局'); }
    });
  } catch (e) {}

  window.addEventListener('xq-auth', refreshAccount);
  refreshAccount();
  SB.refreshBadge();

  // 云端 presence：观战人数 + 房主观战开关（仅在配置了 Supabase 时生效）
  let allowSpec = true, lastRoom = '';
  function roomInfo() {
    if (typeof NET === 'undefined' || !NET.online()) return null;
    const d = NET._dbg ? NET._dbg() : {};
    return d.room ? { room: d.room, isHost: !!d.isHost, isSpec: !!d.isSpectator } : null;
  }
  function refreshSpecCount(room) {
    SB.spectatorCount(room, n => { const el = $('netSpecCount'); if (el) el.textContent = (typeof __tr === 'function' ? __tr('观战 ' + n + ' 人') : '观战 ' + n + ' 人'); });
  }
  setInterval(() => {
    const info = roomInfo();
    const countEl = $('netSpecCount'), toggle = $('netSpecToggle');
    if (!info) { if (countEl) countEl.textContent = (typeof __tr === 'function' ? __tr('观战 0 人') : '观战 0 人'); if (toggle) toggle.style.display = 'none'; lastRoom = ''; SB.unwatchRoom(); return; }
    if (!SB.configured()) return;
    const role = info.isSpec ? 'spectator' : (info.isHost ? 'host' : 'guest');
    SB.roomJoin(info.room, role);
    if (lastRoom !== info.room) { lastRoom = info.room; SB.watchRoom(info.room, () => refreshSpecCount(info.room)); }
    refreshSpecCount(info.room);
    if (toggle) {
      toggle.style.display = info.isHost ? '' : 'none';
      toggle.textContent = '允许观战：' + (allowSpec ? '开' : '关');
    }
  }, 2000);
  if ($('netSpecToggle')) $('netSpecToggle').addEventListener('click', () => {
    allowSpec = !allowSpec;
    const info = roomInfo();
    if (info) SB.setAllowSpectators(info.room, allowSpec);
    $('netSpecToggle').textContent = '允许观战：' + (allowSpec ? '开' : '关');
  });
})();
