/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

// ============================== 棋盘渲染 ==============================
const CELL = 54, PAD = 34, PR = 23;
const COLS = 9, ROWS = 10;

const PIECE_CHARS = {
  [W_ROOK]: '俥', [W_ADVISOR]: '仕', [W_CANNON]: '砲', [W_PAWN]: '兵',
  [W_KNIGHT]: '傌', [W_BISHOP]: '相', [W_KING]: '帅',
  [B_ROOK]: '车', [B_ADVISOR]: '士', [B_CANNON]: '炮', [B_PAWN]: '卒',
  [B_KNIGHT]: '马', [B_BISHOP]: '象', [B_KING]: '将',
};

const THEMES = {
  wood:  { bg: '#f7ead0', line: '#7a5a33', piece: '#fbf3df', inkRed: '#c0392b', inkDark: '#2b2b2b', label: '#7a5a33' },
  blue:  { bg: '#f4fbff', line: '#4f93d8', piece: '#ffffff', inkRed: '#c0392b', inkDark: '#24455f', label: '#4f93d8' },
  dark:  { bg: '#2b3242', line: '#8fa6c4', piece: '#3a4356', inkRed: '#ff8a7a', inkDark: '#e6eefb', label: '#8fa6c4' },
  paper: { bg: '#fbf6ea', line: '#6b5636', piece: '#fffaf0', inkRed: '#b8352a', inkDark: '#3a2f22', label: '#6b5636' },
};

class BoardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.flipped = false;
    this.theme = THEMES.wood;
    this.selectedSq = -1;
    this.legalTargets = [];
    this.evasionTargets = [];
    this.suggestFrom = -1;
    this.suggestTo = -1;
    this.lastFrom = -1;
    this.lastTo = -1;
    this.boardData = new Array(90).fill(0);
    this.inCheckKingSq = -1;
    this.drag = null; // { sq, x, y }
    this.hoverSq = -1;
    this.bgImg = null;
    this.fontFamily = 'KaiTi';
    this.lineWidth = 1.2;
    this.colorblind = false;
    this.markerStyle = 'dot';   // dot | ring | arrow
    this.lineColor = null;      // 自定义网格线色，null 跟随主题
    this.winnerSq = -1;
    this.cursorSq = -1;     // 键盘光标位置
    this._staticCv = null;   // 静态层离屏缓存（网格 / 河界 / 边线标注）
    this._staticSig = '';
  }
  _renderStatic(sctx) {
    const T = this.theme, w = this.canvas.width, h = this.canvas.height;
    sctx.fillStyle = T.bg;
    sctx.fillRect(0, 0, w, h);
    if (this.bgImg && this.bgImg.complete) sctx.drawImage(this.bgImg, 0, 0, w, h);

    sctx.strokeStyle = this.lineColor || T.line; sctx.lineWidth = this.lineWidth;
    for (let r = 0; r < ROWS; r++) {
      const y = PAD + r * CELL;
      sctx.beginPath(); sctx.moveTo(PAD, y); sctx.lineTo(PAD + 8 * CELL, y); sctx.stroke();
    }
    for (let c = 0; c < COLS; c++) {
      const x = PAD + c * CELL;
      sctx.beginPath();
      if (c === 0 || c === 8) { sctx.moveTo(x, PAD); sctx.lineTo(x, PAD + 9 * CELL); }
      else {
        sctx.moveTo(x, PAD); sctx.lineTo(x, PAD + 4 * CELL);
        sctx.moveTo(x, PAD + 5 * CELL); sctx.lineTo(x, PAD + 9 * CELL);
      }
      sctx.stroke();
    }
    sctx.lineWidth = 2.4; sctx.strokeRect(PAD - 8, PAD - 8, 16 + 8 * CELL, 16 + 9 * CELL);
    sctx.lineWidth = 1.2;

    for (const p of [{ a: 0, b: 2 }, { a: 7, b: 9 }]) {
      const tl = 3 + p.a * 9, tr = 5 + p.a * 9, bl = 3 + p.b * 9, br = 5 + p.b * 9;
      const c1 = this.sqToCanvas(tl), c2 = this.sqToCanvas(br);
      const c3 = this.sqToCanvas(tr), c4 = this.sqToCanvas(bl);
      sctx.beginPath(); sctx.moveTo(c1.x, c1.y); sctx.lineTo(c2.x, c2.y); sctx.stroke();
      sctx.beginPath(); sctx.moveTo(c3.x, c3.y); sctx.lineTo(c4.x, c4.y); sctx.stroke();
    }

    const yRiver = PAD + 4.5 * CELL;
    sctx.font = '20px "KaiTi", "STKaiti", serif';
    sctx.fillStyle = T.label; sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
    sctx.fillText('楚 河', PAD + 2 * CELL, yRiver);
    sctx.fillText('汉 界', PAD + 6 * CELL, yRiver);

    sctx.font = '11px sans-serif';
    const redNums = ['九','八','七','六','五','四','三','二','一'];
    for (let c = 0; c < COLS; c++) {
      const x = PAD + c * CELL;
      sctx.fillStyle = T.label;
      sctx.fillText(String(c + 1), x, PAD + 9 * CELL + 16);
      sctx.fillText(redNums[c], x, PAD - 16);
    }
  }
  ensureStatic() {
    const sig = [this.theme.bg, this.theme.line, this.theme.label, this.flipped ? 1 : 0,
      this.bgImg && this.bgImg.complete ? 1 : 0, this.lineWidth, this.lineColor].join('|');
    if (this._staticCv && this._staticSig === sig) return;
    if (!this._staticCv) this._staticCv = document.createElement('canvas');
    this._staticCv.width = this.canvas.width;
    this._staticCv.height = this.canvas.height;
    this._renderStatic(this._staticCv.getContext('2d'));
    this._staticSig = sig;
  }
  setTheme(name) { this.theme = THEMES[name] || THEMES.wood; this.draw(); }
  setBackground(url) {
    if (!url) { this.bgImg = null; this.draw(); return; }
    const im = new Image();
    im.onload = () => { this.bgImg = im; this.draw(); };
    im.src = url;
  }
  sqToCanvas(sq) {
    const file = sq % 9, rank = Math.floor(sq / 9);
    let cx, cy;
    if (this.flipped) { cx = PAD + (8 - file) * CELL; cy = PAD + rank * CELL; }
    else { cx = PAD + file * CELL; cy = PAD + (9 - rank) * CELL; }
    return { x: cx, y: cy };
  }
  canvasToSq(px, py) {
    let best = Infinity, bestSq = -1;
    for (let sq = 0; sq < 90; sq++) {
      const { x, y } = this.sqToCanvas(sq);
      const d = Math.hypot(px - x, py - y);
      if (d < PR + 5 && d < best) { best = d; bestSq = sq; }
    }
    return bestSq;
  }
  draw() {
    const ctx = this.ctx;
    this.ensureStatic();
    ctx.drawImage(this._staticCv, 0, 0, this.canvas.width, this.canvas.height);

    if (this.lastFrom >= 0 && this.lastTo >= 0) {
      this._hl(this.lastFrom, 'rgba(255,214,90,.30)');
      this._hl(this.lastTo, 'rgba(245,166,35,.50)');
    }
    if (this.selectedSq >= 0) this._hl(this.selectedSq, 'rgba(90,160,240,.35)');

    // 悬停棋子描边
    if (this.hoverSq >= 0 && this.boardData[this.hoverSq] !== NO_PIECE) {
      const h = this.sqToCanvas(this.hoverSq);
      ctx.beginPath(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(37,80,130,.7)';
      ctx.arc(h.x, h.y, PR + 2, 0, Math.PI * 2); ctx.stroke();
    }

    // 键盘光标（虚线环，空格子也可见）
    if (this.cursorSq >= 0) {
      const c = this.sqToCanvas(this.cursorSq);
      ctx.beginPath(); ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(40,90,140,.55)';
      ctx.arc(c.x, c.y, PR + 3, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }

    // 选中棋子到各落点的虚线连接
    if (this.selectedSq >= 0) {
      const a = this.sqToCanvas(this.selectedSq);
      ctx.strokeStyle = 'rgba(90,160,240,.35)'; ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      for (const t of this.legalTargets) {
        const b = this.sqToCanvas(t);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // 胜方将帅高亮
    if (this.winnerSq >= 0) {
      const w = this.sqToCanvas(this.winnerSq);
      ctx.beginPath(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,180,40,.9)';
      ctx.arc(w.x, w.y, PR + 7, 0, Math.PI * 2); ctx.stroke();
    }

    // 合法落点：空位绿点，可吃目标红圈
    for (const t of this.legalTargets) {
      if (this.boardData[t] !== NO_PIECE) this._captureRing(t);
      else this._mark(t);
    }
    for (const t of this.evasionTargets) this._dot(t, 'rgba(210,60,60,.55)', false);

    // AI 推荐着法（绿色虚线环）
    if (this.suggestFrom >= 0 && this.suggestTo >= 0) {
      for (const s of [this.suggestFrom, this.suggestTo]) {
        const p = this.sqToCanvas(s);
        ctx.beginPath(); ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(30,140,70,.9)';
        ctx.arc(p.x, p.y, PR + 6, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    if (this.inCheckKingSq >= 0) {
      const { x, y } = this.sqToCanvas(this.inCheckKingSq);
      const pulse = 1 + 0.12 * Math.sin(Date.now() / 180);
      ctx.beginPath(); ctx.lineWidth = 3; ctx.strokeStyle = '#d22';
      ctx.arc(x, y, (PR + 4) * pulse, 0, Math.PI * 2); ctx.stroke();
    }

    for (let sq = 0; sq < 90; sq++) {
      if (this.drag && sq === this.drag.sq) continue;
      const pc = this.boardData[sq];
      if (pc === NO_PIECE) continue;
      if (sq === this.selectedSq) {
        const { x, y } = this.sqToCanvas(sq);
        this._drawPieceAt(x, y - 4, pc, 1.08);
      } else {
        this._drawPiece(sq, pc);
      }
    }
    if (this.drag) {
      const pc = this.boardData[this.drag.sq];
      if (pc) this._drawPieceAt(this.drag.x, this.drag.y, pc, 0.92);
    }
  }
  _mark(sq) {
    const { x, y } = this.sqToCanvas(sq);
    const ctx = this.ctx;
    if (this.markerStyle === 'ring') {
      ctx.beginPath(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,150,80,.85)';
      ctx.arc(x, y, PR - 5, 0, Math.PI * 2); ctx.stroke();
    } else if (this.markerStyle === 'arrow') {
      ctx.fillStyle = 'rgba(40,150,80,.9)';
      const r = 10;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x - r * 0.7, y + r * 0.6);
      ctx.lineTo(x + r * 0.7, y + r * 0.6);
      ctx.closePath(); ctx.fill();
    } else {
      this._dot(sq, 'rgba(40,150,80,.55)', true);
    }
  }
  _dot(sq, color, hollow) {
    const { x, y } = this.sqToCanvas(sq);
    const ctx = this.ctx;
    if (hollow && this.boardData[sq] !== NO_PIECE) {
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,150,80,.8)';
      ctx.arc(x, y, PR - 3, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
    }
  }
  _captureRing(sq) {
    const { x, y } = this.sqToCanvas(sq);
    const ctx = this.ctx;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(214,58,58,.9)';
    ctx.arc(x, y, PR - 3, 0, Math.PI * 2); ctx.stroke();
  }
  _hl(sq, color) {
    const { x, y } = this.sqToCanvas(sq);
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x - CELL / 2, y - CELL / 2, CELL, CELL);
  }
  _drawPiece(sq, pc) {
    const { x, y } = this.sqToCanvas(sq);
    this._drawPieceAt(x, y, pc, 1);
  }
  _drawPieceAt(x, y, pc, scale) {
    const isRed = pc <= 7;
    const ctx = this.ctx, T = this.theme, r = PR * scale;
    let inkRed = T.inkRed, inkDark = T.inkDark;
    if (this.colorblind) { inkRed = '#1f77b4'; inkDark = '#222222'; }
    ctx.beginPath(); ctx.arc(x + 1, y + 2, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = T.piece; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = isRed ? inkRed : inkDark; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r - 4, 0, Math.PI * 2);
    ctx.lineWidth = 1; ctx.strokeStyle = isRed ? inkRed : inkDark; ctx.stroke();
    if (this.colorblind) {
      // 形状辅助区分：红方顶部小方块，黑方无标记（不只靠颜色）
      ctx.fillStyle = isRed ? inkRed : inkDark;
      if (isRed) { ctx.fillRect(x - 3, y - r + 4, 6, 6); }
      else { ctx.beginPath(); ctx.arc(x, y - r + 7, 3, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.font = 'bold 22px "' + this.fontFamily + '", "KaiTi", "STKaiti", "SimSun", serif';
    ctx.fillStyle = isRed ? inkRed : inkDark;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(PIECE_CHARS[pc] || '?', x, y + 1);
  }
  update(boardArr, lastFrom, lastTo, inCheckKingSq) {
    this.boardData = boardArr; this.lastFrom = lastFrom; this.lastTo = lastTo;
    this.inCheckKingSq = inCheckKingSq >= 0 ? inCheckKingSq : -1;
    this.draw();
  }
  setSelected(sq, targets) { this.selectedSq = sq; this.legalTargets = targets || []; this.draw(); }
  setEvasion(targets) { this.evasionTargets = targets || []; this.draw(); }
  clearSelection() { this.selectedSq = -1; this.legalTargets = []; this.evasionTargets = []; this.draw(); }
}

// ============================== 对局逻辑 ==============================
let engine, board;
let playerSide = 0;
let searchDepth = 4, searchTimeMs = 3000, aiRandom = false, aiStyle = 'normal';
let aiThinking = false;
const STATE_IDLE = 0, STATE_SELECTED = 1;
let interactionState = STATE_IDLE;
let logEntries = [];
let onlineOver = false, onlineResigned = false;
let handicap = 0, themeName = 'wood';
let soundCfg = loadSoundCfg();
function loadSoundCfg() {
  try {
    const c = JSON.parse(localStorage.getItem('xq-sound-cfg') || 'null');
    if (c) return Object.assign({ on: false, move: true, capture: true, check: true, win: true }, c);
  } catch (e) {}
  return { on: false, move: true, capture: true, check: true, win: true };
}
function saveSoundCfg() { try { localStorage.setItem('xq-sound-cfg', JSON.stringify(soundCfg)); } catch (e) {} }
let historyMoves = [];
let moveTimes = [];
let viewIndex = -1;
let repetition = {};
let pliesNoCapture = 0;
let stats = { win: 0, lose: 0, draw: 0 };
let spectator = false;

const netOn = () => typeof NET !== 'undefined' && NET.online();
function activeSide() { return netOn() ? NET.myColor() : playerSide; }

const statusBox = document.getElementById('statusBox');
const statsBox = document.getElementById('statsBox');
const logBox = document.getElementById('logBox');
const sideBadge = document.getElementById('sideBadge');
const diffBadge = document.getElementById('diffBadge');

function setStatus(text) { statusBox.textContent = __tr(text); }

function sqLabel(sq) {
  const f = sq % 9, r = Math.floor(sq / 9);
  return String.fromCharCode(97 + f) + r;
}

// ---------- 中文记谱 ----------
const RED_DIGIT = ['九', '八', '七', '六', '五', '四', '三', '二', '一'];
const CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function fileNum(file, red) { return red ? RED_DIGIT[file] : String(file + 1); }

function sameFileCount(ff, pc) {
  const type = typeOf(pc), color = pc <= 7 ? 0 : 1;
  let n = 0;
  for (let sq = 0; sq < 90; sq++) {
    const q = engine.board[sq];
    if (q !== NO_PIECE && typeOf(q) === type && (q <= 7 ? 0 : 1) === color && sq % 9 === ff) n++;
  }
  return n;
}
function chineseNotation(f, t, pc) {
  const ff = f % 9, fr = Math.floor(f / 9), tf = t % 9, tr = Math.floor(t / 9);
  const red = pc <= 7, type = typeOf(pc), ch = PIECE_CHARS[pc];
  const dir = tr > fr ? '进' : tr < fr ? '退' : '平';
  let second;
  if (dir === '平' || type === PTYPE_ADVISOR || type === PTYPE_BISHOP) second = fileNum(tf, red);
  else second = red ? CN_NUM[Math.abs(tr - fr)] : String(Math.abs(tr - fr));
  let prefix = '';
  if (sameFileCount(ff, pc) >= 2) {
    // 同列双子：靠近己方底线者为后，反之为前
    const backRank = red ? 0 : 9;
    prefix = (fr === backRank || Math.abs(fr - backRank) < 4) ? '后' : '前';
  }
  return prefix + ch + fileNum(ff, red) + dir + second;
}

function reasonTag(movedPc, capPc, inCheck, from, to) {
  if (inCheck) return '〔将军〕';
  if (capPc) return '〔吃子〕';
  if (typeOf(movedPc) === PTYPE_PAWN) return '〔推进〕';
  const fr = Math.floor(from / 9), tr = Math.floor(to / 9);
  if (tr !== fr) return '〔调动〕';
  return '〔占位〕';
}

// ---------- 子力 ----------
const VAL = { [PTYPE_ROOK]: 90, [PTYPE_KNIGHT]: 40, [PTYPE_CANNON]: 45, [PTYPE_BISHOP]: 20, [PTYPE_ADVISOR]: 20, [PTYPE_PAWN]: 10, [PTYPE_KING]: 0 };
function countMaterial() {
  const rem = [{ v: 0, pcs: [] }, { v: 0, pcs: [] }];
  for (let sq = 0; sq < 90; sq++) {
    const pc = engine.board[sq];
    if (pc === NO_PIECE) continue;
    const c = pc <= 7 ? 0 : 1;
    rem[c].v += VAL[typeOf(pc)] || 0;
    rem[c].pcs.push(pc);
  }
  return rem;
}
function refreshCaptured() {
  if (!engine) return;
  const rem = countMaterial();
  const diff = rem[0].v - rem[1].v;
  const redTxt = diff >= 0 ? `+${diff}` : `${diff}`;
  const capR = document.getElementById('capRedScore');
  const capB = document.getElementById('capBlackScore');
  if (capR) capR.textContent = redTxt;
  if (capB) capB.textContent = `${-diff >= 0 ? '+' : ''}${-diff}`;
  const barR = document.getElementById('scoreRed'), barB = document.getElementById('scoreBlack');
  if (barR && barB) {
    let redShare = 50 + diff / 40; // 每 40 分约一格
    redShare = Math.max(8, Math.min(92, redShare));
    barR.style.width = redShare + '%';
    barB.style.width = (100 - redShare) + '%';
  }
}

function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

// ---------- 音效（WebAudio 轻提示，默认关） ----------
let audioCtx = null;
function sound(kind) {
  if (!soundCfg.on) return;
  const sndMap = { move: 'move', capture: 'capture', check: 'check', win: 'win', bad: 'move' };
  if (!soundCfg[sndMap[kind] || 'move']) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    const freq = { move: 320, capture: 200, check: 660, bad: 140, win: 520 }[kind] || 320;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.08, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
    o.start(); o.stop(audioCtx.currentTime + 0.2);
  } catch (e) {}
}

// ---------- 战绩存档 ----------
function loadStats() {
  try {
    const s = JSON.parse(localStorage.getItem('xq_stats_v1'));
    stats = Object.assign({ win: 0, lose: 0, draw: 0, streak: 0, bestStreak: 0, recent: [] }, s);
  }
  catch (e) { stats = { win: 0, lose: 0, draw: 0, streak: 0, bestStreak: 0, recent: [] }; try { localStorage.removeItem('xq_stats_v1'); } catch (_) {} }
}
function saveStats() { try { localStorage.setItem('xq_stats_v1', JSON.stringify(stats)); } catch (e) {} }
function recordResult(r) {
  stats[r] = (stats[r] || 0) + 1;
  if (r === 'win') { stats.streak = (stats.streak || 0) + 1; stats.bestStreak = Math.max(stats.bestStreak || 0, stats.streak); }
  else if (r === 'lose') { stats.streak = 0; }
  const mode = netOn() ? '联机' : ('AI·' + (document.querySelector('[data-depth].active') ? document.querySelector('[data-depth].active').dataset.name : '中'));
  stats.byMode = stats.byMode || {};
  stats.byMode[mode] = stats.byMode[mode] || { win: 0, lose: 0, draw: 0 };
  stats.byMode[mode][r] = (stats.byMode[mode][r] || 0) + 1;
  const entry = {
    date: new Date().toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    result: r, moves: historyMoves.length,
    mode, los: historyMoves.map(m => m.slice())
  };
  stats.recent = Array.isArray(stats.recent) ? stats.recent : [];
  stats.recent.unshift(entry);
  stats.recent = stats.recent.slice(0, 20);
  saveStats(); refreshStatsLine(); refreshRecentList();
  try {
    if (window.SB && window.SB.configured()) {
      window.SB.cloudPush();
      if (window.SB.isAuthed && window.SB.isAuthed()) {
        const dEl = document.querySelector('[data-depth].active');
        window.SB.submitGame({
          result: r === 'lose' ? 'loss' : r,
          mode: netOn() ? 'online' : 'ai',
          difficulty: dEl ? dEl.dataset.name : null,
          moves: historyMoves.map(m => (m && m.slice) ? m.slice() : m)
        });
      }
    }
  } catch (e) {}
}
function refreshStatsLine() {
  const el = document.getElementById('statsBox');
  const base = `胜 ${stats.win} · 负 ${stats.lose} · 和 ${stats.draw}` + (stats.streak ? ` · 连胜 ${stats.streak}` : '');
  let badges = [];
  if ((stats.win || 0) >= 1) badges.push('🏅 首胜');
  if ((stats.bestStreak || 0) >= 3) badges.push('🔥 三连胜');
  if ((stats.bestStreak || 0) >= 5) badges.push('👑 五连胜');
  const byMode = stats.byMode || {};
  const modeLines = Object.keys(byMode).map(k => {
    const m = byMode[k];
    return `${k}:${m.win}胜${m.lose}负${m.draw}和`;
  });
  if (el) el.textContent = base + (modeLines.length ? '\n' + modeLines.join(' · ') : '') + (badges.length ? '\n' + badges.join(' ') : '');
  const sb = document.getElementById('streakBadge');
  if (sb) sb.textContent = stats.bestStreak ? `最佳连胜 ${stats.bestStreak}` : '';
}
function refreshRecentList() {
  const box = document.getElementById('recentList'); if (!box) return;
  const rec = Array.isArray(stats.recent) ? stats.recent : [];
  if (!rec.length) { box.innerHTML = '<div style="color:#8aa7c4">暂无历史对局</div>'; return; }
  const label = { win: '✅ 胜', lose: '❎ 负', draw: '🤝 和' };
  box.innerHTML = rec.map((g, i) =>
    `<div data-recent="${i}"><b>${label[g.result] || g.result}</b> ${g.mode} · ${g.moves}手 · ${g.date}</div>`
  ).join('');
  box.querySelectorAll('[data-recent]').forEach(d => d.addEventListener('click', () => {
    const g = rec[+d.dataset.recent];
    if (g && Array.isArray(g.los)) { XQ.replayMoves(g.los); XQ.appendLog('📂 已载入历史对局（只读复盘）'); }
  }));
}

function boardKey() { return engine.board.join(','); }

function saveGame() {
  try { localStorage.setItem('xq_game_v1', JSON.stringify(historyMoves)); } catch (e) {}
}
function clearGame() {
  try { localStorage.removeItem('xq_game_v1'); } catch (e) {}
}
function loadSavedGame() {
  let los = null;
  try { los = JSON.parse(localStorage.getItem('xq_game_v1') || 'null'); } catch (e) { try { localStorage.removeItem('xq_game_v1'); } catch (_) {} }
  if (Array.isArray(los) && los.length) replayMoves(los);
}

function endgameNote() {
  const off = [0, 0];
  for (let sq = 0; sq < 90; sq++) {
    const pc = engine.board[sq];
    if (pc === NO_PIECE || typeOf(pc) === PTYPE_KING) continue;
    off[pc <= 7 ? 0 : 1]++;
  }
  if (off[0] === 0 && off[1] === 0) return '例和：双方仅剩将帅';
  if (off[0] === 0 && off[1] > 0) return '例胜：红方仅剩将帅，黑方有子';
  if (off[1] === 0 && off[0] > 0) return '例胜：黑方仅剩将帅，红方有子';
  return '';
}

function checkNaturalDraw() {
  if (onlineOver) return false;
  if (pliesNoCapture >= 120) {
    onlineOver = true;
    setStatus('🤝 60 回合无吃子，自然限着判和');
    appendLog('🤝 自然限着判和');
    if (!netOn() && !spectator) recordResult('draw');
    return true;
  }
  return false;
}

function refreshBoard() {
  const state = JSON.parse(engine.getBoard());
  let checkSq = -1;
  if (state.inCheck) checkSq = engine.kingSq[state.sideToMove];
  board.update(state.board, state.lastMoveFrom, state.lastTo, checkSq);
  board.suggestFrom = -1; board.suggestTo = -1;
  refreshCaptured();
  refreshStatsLine();
  updateReplayBar();

  const legal = engine.generateLegal();
  if (state.inCheck) board.setEvasion(legal.map(m => engine._toSq(m))); else board.setEvasion([]);

  if (onlineResigned) return true;

  if (state.isGameOver || legal.length === 0) {
    onlineOver = true;
    const side = state.sideToMove === 0 ? '红方' : '黑方';
    const verdict = state.inCheck ? '被将死' : '困毙无子可走';
    const winnerColor = state.sideToMove === 0 ? 1 : 0;
    const winner = winnerColor === 0 ? '红方' : '黑方';
    board.winnerSq = engine.kingSq[winnerColor] >= 0 ? engine.kingSq[winnerColor] : -1;
    setStatus(`🏁 ${side}${verdict}，${winner} 获胜！`);
    setThinking(false);
    sound('win');
    if (!netOn()) recordResult(state.sideToMove === playerSide ? 'lose' : 'win');
    return true;
  }
  if (checkNaturalDraw()) { setThinking(false); return true; }
  onlineOver = false;
  const note = endgameNote();
  const sideName = state.sideToMove === 0 ? '红方' : '黑方';
  if (netOn()) {
    setStatus(state.sideToMove === NET.myColor()
      ? (state.inCheck ? `⚠️ ${sideName} 被将军，轮到你` : '🟢 轮到你')
      : (state.inCheck ? `⚠️ ${sideName} 被将军` : '⏳ 等待对手…'));
  } else if (state.inCheck) {
    setStatus(`⚠️ ${sideName} 被将军！`);
  } else {
    setStatus(state.sideToMove === playerSide ? `${sideName} 走棋` : 'AI 思考中…');
  }
  if (note) { const sb = document.getElementById('statusBox'); if (sb) sb.textContent += ' · ' + note; }
  applyLocalMode();
  return false;
}

function renderLog() {
  if (!logEntries.length) { logBox.textContent = '棋谱记录将显示在这里…'; return; }
  logBox.innerHTML = logEntries.map((t, i) =>
    `<div class="log-entry" data-idx="${i}">${escapeHtml(t)}</div>`
  ).join('');
  logBox.scrollTop = logBox.scrollHeight;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function appendLog(text) {
  logEntries.push(__tr(text));
  if (logEntries.length > 200) logEntries.splice(0, logEntries.length - 200);
  renderLog();
  logBox.scrollTop = logBox.scrollHeight;
}

function setThinking(on) {
  aiThinking = on;
  document.getElementById('undoBtn').disabled = on;
  document.getElementById('resetBtn').disabled = on;
  document.querySelectorAll('[data-side]').forEach(b => b.disabled = on);
  document.querySelectorAll('[data-depth]').forEach(b => b.disabled = on);
  if (on) setStatus('AI 思考中…');
}

function applyLocalMode() {
  const on = netOn();
  const sg = document.getElementById('sideGroup'), dg = document.getElementById('diffGroup');
  if (sg) sg.style.display = on ? 'none' : '';
  if (dg) dg.style.display = on ? 'none' : '';
}

function applyHandicap() {
  if (!handicap) return;
  const aiColor = 1 - playerSide;
  const sqOf = pc => engine.board.findIndex((q, i) => q === pc);
  const remove = sq => { if (sq >= 0) { engine.board[sq] = NO_PIECE; } };
  const blackKnight = [13, 19], blackCannon = [11];
  const redKnight = [1, 7], redCannon = [2];
  if (aiColor === 1) {
    if (handicap === 1) remove(blackKnight[0]);
    if (handicap === 2) { remove(blackKnight[0]); remove(blackKnight[1]); }
    if (handicap === 3) remove(blackCannon[0]);
  } else {
    if (handicap === 1) remove(redKnight[0]);
    if (handicap === 2) { remove(redKnight[0]); remove(redKnight[1]); }
    if (handicap === 3) remove(redCannon[0]);
  }
}

function resetEngine() {
  engine = new XiangqiEngine();
  engine.newGame('');
  applyHandicap();
  if (board) board.winnerSq = -1;
  board.clearSelection();
  interactionState = STATE_IDLE;
  logEntries = []; historyMoves = []; repetition = {}; pliesNoCapture = 0; viewIndex = -1;
  moveTimes = [];
  renderLog();
  onlineOver = false; onlineResigned = false;
}

function newGame() {
  if (aiThinking || netOn()) return;
  clearGame();
  resetEngine();
  board.flipped = playerSide === 1;
  sideBadge.textContent = playerSide === 0 ? '🔴 你执红先行' : '⚫ 你执黑后行';
  refreshBoard();
  if (playerSide === 1) aiMove();
}

function undoMove() {
  if (aiThinking || netOn()) return;
  const len = engine.moveHistoryLength();
  if (len === 0) return;
  engine.undoMove();
  historyMoves.pop();
  board.clearSelection();
  interactionState = STATE_IDLE;
  logEntries.pop();
  renderLog();
  refreshBoard();
}

// ---------- 联机钩子 ----------
function onlineBegin() {
  resetEngine();
  playerSide = NET.myColor();
  board.flipped = playerSide === 1;
  spectator = !!NET.isSpectator();
  appendLog(`🌐 联机对局开始 · 你执${playerSide === 0 ? '红' : '黑'}${spectator ? '（观战）' : ''}`);
  refreshBoard();
}
function onlineNewRound() {
  resetEngine();
  playerSide = NET.myColor();
  board.flipped = playerSide === 1;
  spectator = !!NET.isSpectator();
  appendLog('🔄 新对局开始');
  refreshBoard();
}
function rebuildLogFromHistory() {
  logEntries = []; historyMoves = [];
  for (const h of engine.moveHistory) {
    historyMoves.push([h.from, h.to]);
    const sideLabel = h.sideToMove === 0 ? '🔴 红' : '⚫ 黑';
    let entry = `${sideLabel} ${chineseNotation(h.from, h.to, h.movedPc)}`;
    if (h.capturedPc) entry += ` 吃${PIECE_CHARS[h.capturedPc]}`;
    logEntries.push(entry);
  }
  renderLog();
}
function replayMoves(los) {
  try {
    const saved = playerSide;
    resetEngine();
    for (const mv of los) {
      const f = mv[0] | 0, t = mv[1] | 0;
      if (f < 0 || f > 89 || t < 0 || t > 89) return false;
      const move = engine._makeMove(f, t);
      if (!engine.generateLegal().includes(move)) return false;
      engine.doMove(move);
    }
    playerSide = saved;
    board.flipped = playerSide === 1;
    rebuildLogFromHistory();
    refreshBoard();
    return true;
  } catch (e) { return false; }
}
function applyOppMove(f, t) {
  const opp = 1 - NET.myColor();
  if (engine.sideToMove !== opp) return false;
  const legal = engine.generateLegal();
  const move = engine._makeMove(f, t);
  if (!legal.includes(move)) return false;
  const movedPc = engine.board[f], capPc = engine.board[t];
  engine.doMove(move);
  historyMoves.push([f, t]);
  saveGame();
  pliesNoCapture = (capPc || typeOf(movedPc) === PTYPE_PAWN) ? 0 : pliesNoCapture + 1;
  const sideLabel = opp === 0 ? '🔴 红' : '⚫ 黑';
  let entry = `◀ ${sideLabel} ${chineseNotation(f, t, movedPc)}`;
  if (capPc) entry += ` 吃${PIECE_CHARS[capPc]}`;
  const st = JSON.parse(engine.getBoard());
  if (st.inCheck) { entry += ' 将'; sound('check'); } else sound(capPc ? 'capture' : 'move');
  appendLog(entry);
  refreshBoard();
  return true;
}
function endOnlineResign(loser) {
  onlineOver = true; onlineResigned = true;
  if (spectator) { setStatus('🏳 对局结束（观战）'); appendLog('🏳 一方认输'); refreshBoard(); return; }
  const iAmLoser = loser === NET.myColor();
  setStatus(iAmLoser ? '🏳 你已认输' : '🏳 对手认输了，你赢了！');
  appendLog(iAmLoser ? '🏳 你已认输' : '🏳 对手认输');
  recordResult(iAmLoser ? 'lose' : 'win');
  refreshBoard();
}
function endOnlineDraw() {
  onlineOver = true; onlineResigned = true;
  setStatus('🤝 双方同意和棋');
  appendLog('🤝 和棋');
  if (!spectator) recordResult('draw');
  refreshBoard();
}
function onlineUndoApply() {
  let n = 0;
  while (engine.moveHistoryLength() > 0 && n < 2) { engine.undoMove(); n++; historyMoves.pop(); }
  board.clearSelection();
  interactionState = STATE_IDLE;
  logEntries = logEntries.slice(0, Math.max(0, logEntries.length - n));
  renderLog();
  refreshBoard();
}

// ---------- 开局库 ----------
const BOOK = {
  '': [[19, 22], [25, 22], [18, 21], [26, 21]],
  '19-22': [[7, 16], [1, 16]],
};
function bookMove(los) {
  const key = los.map(m => m[0] + '-' + m[1]).join(' ');
  const cands = BOOK[key];
  if (cands && cands.length) return cands[Math.floor(Math.random() * cands.length)];
  return null;
}

async function aiMove() {
  if (netOn()) return;
  setThinking(true);
  await new Promise(r => setTimeout(r, 60));
  const t0 = Date.now();
  try {
    let best = null;
    const bm = bookMove(historyMoves);
    const legal = engine.generateLegal();
    if (bm && legal.includes(engine._makeMove(bm[0], bm[1]))) best = engine._makeMove(bm[0], bm[1]);
    if (!best) {
      best = await __xqSearch(searchDepth, searchTimeMs, engine);
      if (aiRandom && Math.random() < 0.35 && legal.length > 1) best = legal[Math.floor(Math.random() * legal.length)];
    }
    if (!best) { setStatus('AI 无合法走棋 — 你赢了！'); setThinking(false); return; }
    const from = engine._fromSq(best), to = engine._toSq(best);
    const movedPc = engine.board[from], capPc = engine.board[to];
    const sideLabel = engine.sideToMove === 0 ? '🔴 红' : '⚫ 黑';
    engine.doMove(best);
    historyMoves.push([from, to]);
    saveGame();
    pliesNoCapture = (capPc || typeOf(movedPc) === PTYPE_PAWN) ? 0 : pliesNoCapture + 1;
    let entry = `${sideLabel} ${chineseNotation(from, to, movedPc)}`;
    if (capPc) entry += ` 吃${PIECE_CHARS[capPc]}`;
    const st = JSON.parse(engine.getBoard());
    if (st.inCheck) { entry += ' 将'; sound('check'); } else sound(capPc ? 'capture' : 'move');
    entry += reasonTag(movedPc, capPc, st.inCheck, from, to);
    appendLog(entry);
    const nodes = engine.nodes || 0;
    statsBox.title = `深度 ${searchDepth} · 节点 ${nodes} · 用时 ${Date.now() - t0}ms`;
  } catch (e) {
    console.error(e);
    setStatus('AI 搜索出错');
  }
  setThinking(false);
  board.clearSelection();
  interactionState = STATE_IDLE;
  refreshBoard();
}

// AI 推荐着法（只提示不走出）
function suggestMove() {
  if (aiThinking) return;
  const legal = engine.generateLegal();
  if (!legal.length) { appendLog('当前局面无合法着法'); return; }
  let best = null;
  const bm = bookMove(historyMoves);
  if (bm && legal.includes(engine._makeMove(bm[0], bm[1]))) best = engine._makeMove(bm[0], bm[1]);
  else best = engine.searchPosition(searchDepth, searchTimeMs);
  if (!best) return;
  const f = engine._fromSq(best), t = engine._toSq(best), pc = engine.board[f];
  board.suggestFrom = f; board.suggestTo = t; board.draw();
  appendLog('💡 AI 参考：' + chineseNotation(f, t, pc) + '（坐标 ' + sqLabel(f) + sqLabel(t) + '）');
}

function selectPiece(sq) {
  const targets = JSON.parse(engine.getLegalMovesFrom(sq));
  board.setSelected(sq, targets);
  interactionState = STATE_SELECTED;
  const eats = targets.filter(t => engine.board[t] !== NO_PIECE).length;
  setStatus(`可走 ${targets.length} 步${eats ? ` · 可吃 ${eats}` : ''}`);
}

// 非法走子的中文原因（最佳努力判断，兜底为通用提示）
function lineBetween(a, b) {
  const df = fileOf(b) - fileOf(a), dr = rankOf(b) - rankOf(a);
  const sf = Math.sign(df), sr = Math.sign(dr);
  if (sf !== 0 && sr !== 0 && Math.abs(df) !== Math.abs(dr)) return null;
  const out = [];
  let f = fileOf(a) + sf, r = rankOf(a) + sr;
  while (f !== fileOf(b) || r !== rankOf(b)) { out.push(makeSquare(f, r)); f += sf; r += sr; }
  return out;
}
function moveReason(from, to) {
  if (!isValidSquare(from) || !isValidSquare(to)) return '落点不在棋盘内';
  const pc = engine.board[from];
  if (!pc) return '该位置没有棋子';
  const t = typeOf(pc), c = colorOf(pc);
  const df = fileOf(to) - fileOf(from), dr = rankOf(to) - rankOf(from);
  const af = Math.abs(df), ar = Math.abs(dr);
  if (t === PTYPE_KNIGHT) {
    const leg = af === 0 ? from - Math.sign(dr) * 9 : from - Math.sign(df) * 1;
    if (isValidSquare(leg) && engine.board[leg]) return '马腿被别住，跳不过去';
  }
  if (t === PTYPE_BISHOP) {
    const eye = makeSquare((fileOf(from) + fileOf(to)) / 2, (rankOf(from) + rankOf(to)) / 2);
    if (isValidSquare(eye) && engine.board[eye]) return '象眼被塞住，飞不过去';
    if (crossedRiver(from, c) !== crossedRiver(to, c) && onRedSide(to) !== onRedSide(from)) return '象不能过河';
  }
  if (t === PTYPE_ADVISOR || t === PTYPE_KING) {
    if (!inPalace(to, c)) return '不能走出九宫';
  }
  if (t === PTYPE_PAWN) {
    if (!crossedRiver(from, c)) {
      if (df !== 0) return '兵卒尚未过河，不能横走';
      if ((c === WHITE && dr < 0) || (c === BLACK && dr > 0)) return '兵卒不能后退';
    }
  }
  const line = lineBetween(from, to);
  if (line) {
    const blockers = line.filter(s => engine.board[s]);
    if (t === PTYPE_CANNON) {
      if (engine.board[to]) { if (blockers.length !== 1) return '炮吃子必须隔一个棋子当炮架'; }
      else if (blockers.length !== 0) return '炮走动路线被棋子堵住';
    } else if (blockers.length) return '车的行进路线被棋子堵住';
  }
  return '该走法不合法，或将导致己方被将军';
}

function tryMove(from, to) {
  const legal = engine.generateLegal();
  const move = engine._makeMove(from, to);
  if (!legal.includes(move)) return false;
  // 低难度下记录 AI 参考着法，用于复盘对照（避免高深度下重复搜索拖慢）
  let refMove = null, refPc = 0;
  if (searchDepth <= 4 && !netOn()) {
    const bm = bookMove(historyMoves);
    if (bm && legal.includes(engine._makeMove(bm[0], bm[1]))) refMove = engine._makeMove(bm[0], bm[1]);
    else refMove = engine.searchPosition(Math.max(1, searchDepth - 1), 1000);
    if (refMove) refPc = engine.board[engine._fromSq(refMove)];
  }
  const us = engine.sideToMove;
  if (to === engine.kingSq[1 - us]) return false;
  const movedPc = engine.board[from], capPc = engine.board[to];
  const sideLabel = us === 0 ? '🔴 红' : '⚫ 黑';
  engine.doMove(move);
  historyMoves.push([from, to]);
  saveGame();
  const isPawn = typeOf(movedPc) === PTYPE_PAWN;
  pliesNoCapture = (capPc || isPawn) ? 0 : pliesNoCapture + 1;
  let entry = `${sideLabel} ${chineseNotation(from, to, movedPc)}`;
  if (capPc) entry += ` 吃${PIECE_CHARS[capPc]}`;
  const st = JSON.parse(engine.getBoard());
  if (st.inCheck) { entry += ' 将'; sound('check'); } else sound(capPc ? 'capture' : 'move');
  vibrate(capPc ? 30 : 12);
  appendLog(entry);
  if (refMove && engine._fromSq(refMove) !== from) {
    const rf = engine._fromSq(refMove), rt = engine._toSq(refMove);
    appendLog('↳ AI 参考着法：' + chineseNotation(rf, rt, refPc) + '（非强制，仅作对照）');
  }
  const k = boardKey();
  repetition[k] = (repetition[k] || 0) + 1;
  if (repetition[k] === 2) appendLog('♻️ 局面重复一次，继续不变重复可能被判和');
  if (repetition[k] >= 3) {
    appendLog('⚠️ 三次重复局面，按规则判和');
    onlineOver = true;
    setStatus('🤝 三次重复局面，判和');
    if (!netOn() && !spectator) recordResult('draw');
  }
  return true;
}

function illegalFeedback(from, to) {
  sound('bad');
  board.canvas.classList.remove('shake');
  void board.canvas.offsetWidth;
  board.canvas.classList.add('shake');
  if (from != null && to != null) {
    const reason = moveReason(from, to);
    if (reason) appendLog('⚠️ ' + reason);
  }
}

function handleClick(e) {
  if (aiThinking || spectator) return;
  if (viewIndex >= 0) { exitReplay(); }
  const rect = board.canvas.getBoundingClientRect();
  const sx = board.canvas.width / rect.width, sy = board.canvas.height / rect.height;
  const px = (e.clientX - rect.left) * sx, py = (e.clientY - rect.top) * sy;
  const sq = board.canvasToSq(px, py);
  if (sq < 0) { board.clearSelection(); interactionState = STATE_IDLE; return; }

  const state = JSON.parse(engine.getBoard());
  const mySide = activeSide();
  if (state.isGameOver || mySide === null || state.sideToMove !== mySide) return;

  const pc = state.board[sq];
  const pcSide = pc === 0 ? -1 : (pc <= 7 ? 0 : 1);

  if (interactionState === STATE_IDLE) {
    if (pcSide === mySide) selectPiece(sq);
  } else {
    if (pcSide === mySide) { selectPiece(sq); return; }
    if (board.legalTargets.includes(sq)) {
      const from = board.selectedSq, to = sq;
      if (tryMove(from, to)) {
        board.clearSelection(); interactionState = STATE_IDLE;
        if (refreshBoard()) return;
        if (netOn()) NET.afterMyMove(from, to); else aiMove();
      }
    } else {
      illegalFeedback(board.selectedSq, sq);
      board.clearSelection(); interactionState = STATE_IDLE;
    }
  }
}

// ---------- 拖拽走子 ----------
function bindDrag() {
  const cv = board.canvas;
  let dragSq = -1;
  const pos = e => {
    const rect = cv.getBoundingClientRect();
    const sx = cv.width / rect.width, sy = cv.height / rect.height;
    const cx = (e.clientX - rect.left) * sx, cy = (e.clientY - rect.top) * sy;
    return { px: cx, py: cy, sq: board.canvasToSq(cx, cy) };
  };
  cv.addEventListener('pointerdown', e => {
    if (aiThinking || spectator) return;
    const state = JSON.parse(engine.getBoard());
    const mySide = activeSide();
    if (state.isGameOver || mySide === null || state.sideToMove !== mySide) return;
    const { sq } = pos(e);
    if (sq < 0) return;
    const pc = state.board[sq];
    const pcSide = pc === 0 ? -1 : (pc <= 7 ? 0 : 1);
    if (pcSide === mySide) { dragSq = sq; board.drag = { sq, x: e.clientX, y: e.clientY }; board.draw(); }
  });
  cv.addEventListener('pointermove', e => {
    if (dragSq < 0) return;
    const rect = cv.getBoundingClientRect();
    board.drag.x = (e.clientX - rect.left) * (cv.width / rect.width);
    board.drag.y = (e.clientY - rect.top) * (cv.height / rect.height);
    board.draw();
  });
  cv.addEventListener('pointerup', e => {
    if (dragSq < 0) return;
    const { sq } = pos(e);
    board.drag = null;
    if (sq >= 0 && sq !== dragSq) {
      const targets = JSON.parse(engine.getLegalMovesFrom(dragSq));
      if (targets.includes(sq)) {
        if (tryMove(dragSq, sq)) {
          board.clearSelection();
          if (refreshBoard()) { dragSq = -1; return; }
          if (netOn()) NET.afterMyMove(dragSq, sq); else aiMove();
        }
      } else illegalFeedback(dragSq, sq);
    }
    dragSq = -1; board.clearSelection();
  });
}

// ---------- 复盘导航 ----------
function updateReplayBar() {
  const prev = document.getElementById('repPrev'), next = document.getElementById('repNext'), pos = document.getElementById('repPos');
  const total = historyMoves.length;
  if (pos) pos.textContent = viewIndex < 0 ? `${total} / ${total}` : `${viewIndex + 1} / ${total}`;
  if (prev) prev.disabled = viewIndex === 0 || total === 0;
  if (next) next.disabled = viewIndex >= total - 1;
}
function renderSnapshot(k) {
  const snap = new XiangqiEngine(); snap.newGame('');
  for (let i = 0; i < k; i++) {
    const [f, t] = historyMoves[i];
    snap.doMove(snap._makeMove(f, t));
  }
  const st = JSON.parse(snap.getBoard());
  board.update(st.board, st.lastMoveFrom, st.lastMoveTo, st.inCheck ? snap.kingSq[st.sideToMove] : -1);
}
function exitReplay() { viewIndex = -1; board.update(JSON.parse(engine.getBoard()).board, engine.moveHistoryLength() ? engine.moveHistory[engine.moveHistoryLength()-1].from : -1, engine.moveHistoryLength() ? engine.moveHistory[engine.moveHistoryLength()-1].to : -1, -1); updateReplayBar(); }
function replayPrev() { if (historyMoves.length === 0) return; viewIndex = viewIndex < 0 ? historyMoves.length - 1 : Math.max(0, viewIndex - 1); renderSnapshot(viewIndex); updateReplayBar(); }
function replayNext() { if (viewIndex < 0) return; viewIndex++; if (viewIndex >= historyMoves.length) exitReplay(); else { renderSnapshot(viewIndex); updateReplayBar(); } }

// ---------- 棋谱导入（坐标 UCCI：a0a1 形式，兼容导出的记谱文本） ----------
function sqFromLabel(s) {
  s = (s || '').trim().toLowerCase();
  if (s.length < 2) return -1;
  const f = s.charCodeAt(0) - 97, r = parseInt(s.slice(1), 10);
  if (f < 0 || f > 8 || isNaN(r) || r < 0 || r > 9) return -1;
  return makeSquare(f, r);
}
function importMoves(text) {
  resetEngine();
  const tokens = text.match(/[a-i]\d[a-i]\d/g) || [];
  let ok = 0;
  for (const tk of tokens) {
    const f = sqFromLabel(tk.slice(0, 2)), t = sqFromLabel(tk.slice(2, 4));
    if (f < 0 || t < 0) continue;
    const legal = engine.generateLegal();
    const mv = engine._makeMove(f, t);
    if (legal.includes(mv)) { engine.doMove(mv); historyMoves.push([f, t]); ok++; }
    else break;
  }
  rebuildLogFromHistory(); refreshBoard();
  appendLog('📥 已导入 ' + ok + ' 手棋谱');
  return ok;
}

// ---------- 棋谱导出 ----------
function exportPGN() {
  const cn = historyMoves.map((m, i) => {
    const h = engine.moveHistory[i];
    const ch = h ? PIECE_CHARS[h.movedPc] : '?';
    const note = h && h.capturedPc ? ` 吃${PIECE_CHARS[h.capturedPc]}` : '';
    return `${i + 1}. ${ch} ${chineseNotation(h ? h.from : m[0], h ? h.to : m[1], h ? h.movedPc : 0)}${note}`;
  });
  const coord = historyMoves.map((m, i) => `${i + 1}. ${sqLabel(m[0])}${sqLabel(m[1])}`);
  const text = `中国象棋对局\n共 ${historyMoves.length} 手\n\n【中文记谱】\n${cn.join('\n')}\n\n【坐标 UCCI】\n${coord.join(' ')}`;
  try {
    var cp = navigator.clipboard && navigator.clipboard.writeText(text);
    if (cp && typeof cp.then === 'function') {
      cp.then(function () { appendLog('📋 棋谱（中文记谱 + 坐标）已复制'); }, function () { appendLog(text); });
    } else {
      appendLog('📋 棋谱（中文记谱 + 坐标）已复制');
    }
  }
  catch (e) { appendLog(text); }
  // 同时下载一份文本
  try {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'xiangqi-game.txt'; a.click();
  } catch (e) {}
}

// ============================== 控件绑定 ==============================
(function init() {
  try {
    board = new BoardRenderer(document.getElementById('boardCanvas'));
    board.canvas.addEventListener('click', handleClick);
    bindDrag();
    document.getElementById('undoBtn').addEventListener('click', undoMove);
    document.getElementById('resetBtn').addEventListener('click', newGame);
    document.getElementById('repPrev').addEventListener('click', replayPrev);
    document.getElementById('repNext').addEventListener('click', replayNext);
    document.getElementById('netExportBtn').addEventListener('click', exportPGN);

    loadStats();

    // 暴露给扩展脚本使用的本地接口
    window.XQ = {
      get engine() { return engine; },
      get board() { return board; },
      get historyMoves() { return historyMoves; },
      get logEntries() { return logEntries; },
      get playerSide() { return playerSide; },
      get stats() { return stats; },
      get onlineOver() { return onlineOver; },
      get viewIndex() { return viewIndex; },
      get historyLen() { return historyMoves.length; },
      get moveCount() { return engine ? engine.moveHistoryLength() : 0; },
      get spectator() { return spectator; },
      get moveTimes() { return moveTimes; },
      newGame, undoMove, refreshBoard, replayMoves, rebuildLogFromHistory, exportPGN, importMoves, suggestMove,
      applyLocalMode, netOn, recordResult, setStatus, appendLog, activeSide,
      moveReason,
      get noCapturePlies() { return pliesNoCapture; },
      getSoundCfg() { return soundCfg; },
      setSoundCategory(k, v) { if (k in soundCfg) { soundCfg[k] = !!v; saveSoundCfg(); } },
      setPlayerSide(s) { playerSide = s; },
      setPerspective(f) { board.flipped = f; refreshBoard(); },
      setAiStyle(v) { aiStyle = v; },
      setColorblind(v) { board.colorblind = !!v; board.draw(); },
      setGridWidth(w) { board.lineWidth = parseFloat(w) || 1.2; board.draw(); },
      setMarkerStyle(v) { board.markerStyle = v || 'dot'; board.draw(); },
      setLineColor(v) { board.lineColor = v || null; board.draw(); },
      setWinner(sq) { board.winnerSq = sq; board.draw(); },
      replayTo(k) { viewIndex = k; renderSnapshot(k); updateReplayBar(); },
      replayNext, replayPrev,
      exitReplay,
      refreshRecentList,
      reload: () => location.reload(),
      loadFEN(fen) {
        resetEngine();
        try { engine.newGame(fen); } catch (e) { appendLog('⚠️ FEN 无法解析'); }
        board.flipped = playerSide === 1;
        rebuildLogFromHistory(); refreshBoard();
      },
      exportBoardPNG() {
        const a = document.createElement('a');
        a.href = board.canvas.toDataURL('image/png');
        a.download = 'xiangqi-board.png';
        a.click();
      }
    };

    if (typeof NET !== 'undefined') {
      NET.bind({
        getMoves: () => historyMoves,
        historyLen: () => engine.moveHistoryLength(),
        replay: replayMoves,
        applyOppMove: applyOppMove,
        onResign: endOnlineResign,
        onDraw: endOnlineDraw,
        beginMatch: onlineBegin,
        newRound: onlineNewRound,
        undoApply: onlineUndoApply,
        isGameOver: () => onlineOver,
        sideToMove: () => engine.sideToMove,
        onLeave: () => { applyLocalMode(); newGame(); }
      });
    }

    document.querySelectorAll('[data-side]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (aiThinking || netOn()) return;
        document.querySelectorAll('[data-side]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        playerSide = parseInt(btn.dataset.side, 10);
        newGame();
      });
    });

    document.querySelectorAll('[data-depth]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (aiThinking || netOn()) return;
        document.querySelectorAll('[data-depth]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        searchDepth = parseInt(btn.dataset.depth, 10);
        searchTimeMs = parseInt(btn.dataset.time, 10);
        aiRandom = btn.dataset.random === '1';
        diffBadge.textContent = __tr(btn.dataset.name) + ' · ' + __tr('深度 ' + searchDepth);
      });
    });

    document.querySelectorAll('[data-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        themeName = btn.dataset.theme;
        board.setTheme(themeName);
        document.body.dataset.theme = themeName;
        document.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('active', b === btn));
      });
    });
    document.getElementById('soundToggle').addEventListener('click', () => {
      soundCfg.on = !soundCfg.on;
      saveSoundCfg();
      document.getElementById('soundBadge').textContent = soundCfg.on ? '音效 开' : '音效 关';
      if (soundCfg.on) sound('move');
    });
    const animSel = document.getElementById('animSel');
    if (animSel) animSel.addEventListener('change', () => document.body.classList.toggle('no-anim', animSel.value === '0'));
    document.getElementById('handicapSel').addEventListener('change', e => {
      handicap = parseInt(e.target.value, 10);
      if (!netOn()) newGame();
    });
    const skinBtn = document.getElementById('skinBtn');
    const skinUpload = document.getElementById('skinUpload');
    if (skinBtn && skinUpload) {
      skinBtn.addEventListener('click', () => skinUpload.click());
      skinUpload.addEventListener('change', e => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = ev => board.setBackground(ev.target.result);
        reader.readAsDataURL(f);
      });
    }

    // 邀请链接回填房间码
    const qr = new URLSearchParams(location.search).get('room');
    const qsp = new URLSearchParams(location.search).get('spectate') === '1';
    if (qr) {
      const j = document.getElementById('netJoinCode'); if (j) j.value = qr;
      if (typeof NET !== 'undefined') {
        NET.openLobby();
        setTimeout(() => NET.joinRoom(qr, false, qsp), 800);
      }
    }

    newGame();
    loadSavedGame();
  } catch (err) {
    console.error(err);
    const s = document.getElementById('statusBox');
    if (s) s.textContent = '⚠️ 初始化失败：' + (err.message || err);
  }
})();
