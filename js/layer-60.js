/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

/* ============================================================================
   60 项增强层（批次：规则 / AI教学 / 界面 / 移动 / 联机 / 云端 / 工程 / 合规 / 本地化 / 运营）
   纯前端叠加，不改动引擎闭包核心；所有访问均做存在性守卫。
============================================================================ */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const LS = {
    get(k,d){ try{ const v=localStorage.getItem(k); return v==null?d:v; }catch(e){ return d; } },
    set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
  };
  const VAL=[0,90,20,45,10,40,20,0];
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  function toast(msg,kind){ if(window.XQToast) return XQToast(msg,kind); }
  function safe(fn){ try{ return fn(); }catch(e){ return undefined; } }
  function xq(){ return window.XQ; }
  const tr = s => (typeof window.__tr === 'function' ? window.__tr(s) : s);

  /* ---------- 偏好读取 ---------- */
  const pref = {
    density: LS.get('xq-density','comfortable'),
    boardZoom: LS.get('xq-board-size','m'),
    moveMode: LS.get('xq-move-mode','tap'),
    commentary: LS.get('xq-commentary','1')==='1',
    wakeLock: false,
    lang: LS.get('xq-lang','zh')
  };

  /* ---------- 小工具：创建按钮 / 行 ---------- */
  function el(tag, cls, text){ const n=document.createElement(tag); if(cls) n.className=cls; if(text!=null) n.textContent=text; return n; }
  function rowIn(groupId){
    const g=$(groupId); if(!g) return null;
    const r=el('div','tool-row'); g.appendChild(r); return r;
  }
  function mkBtn(label, cls, title){
    const b=el('button','mini-btn'+(cls?' '+cls:''),label);
    if(title) b.title=title; return b;
  }

  /* ======================================================================
     批次1 对局与规则
  ====================================================================== */
  /* 1. 局势评分 / 自然限着剩余 / 平均节奏 / 合法着法数 —— 状态行轮询 */
  const metaRow=el('div','xq-meta-row');
  const evalChip=el('span','chip even',tr('— 均势'));
  const limitChip=el('span','chip');
  const paceChip=el('span','chip');
  const legalChip=el('span','chip');
  limitChip.textContent=tr('限着剩余 120 手');
  paceChip.textContent=tr('节奏 —');
  legalChip.textContent=tr('可选 0 着');
  metaRow.append(evalChip, limitChip, paceChip, legalChip);
  const statusBox=$('statusBox');
  if(statusBox) statusBox.parentNode.insertBefore(metaRow, statusBox.nextSibling);

  function materialDiff(){
    const E=xq(); if(!E||!E.engine) return 0;
    let r=0,b=0;
    for(const pc of E.engine.board){ if(pc==null||pc<0) continue; const v=VAL[pc&7]||0; if(pc>>3===0) r+=v; else b+=v; }
    return r-b; // 红方 - 黑方
  }
  function refreshMeta(){
    const E=xq(); if(!E||!E.engine) return;
    try{
      const eng=E.engine;
      let sc=eng.evaluate(); // sideToMove 视角
      const stm=eng.sideToMove;
      // 转成红方视角
      let redScore = stm===0 ? sc : -sc;
      const diff=materialDiff();
      let label, cls;
      if(redScore>=60||diff>=60){ label=tr(E.playerSide===0?'🔴 我方优势':'🔴 红方优势')+' · '+tr('子力 +'+Math.max(diff,0)); cls='adv-r'; }
      else if(redScore<=-60||diff<=-60){ label=tr(E.playerSide===1?'⚫ 我方优势':'⚫ 黑方优势')+' · '+tr('子力 +'+Math.max(-diff,0)); cls='adv-b'; }
      else { label=tr('⚖ 均势') + (diff!==0?(' · '+tr('子力差 '+diff)):''); cls='even'; }
      evalChip.textContent=label; evalChip.className='chip '+cls;
      // 自然限着剩余（无吃子且无兵走动计 120 手判和）
      const nc=E.noCapturePlies||0;
      const rem=Math.max(0,120-nc);
      limitChip.textContent=tr('限着剩余 '+rem+' 手');
      limitChip.className='chip'+(rem<=20?' adv-r':'');
      // 平均思考节奏
      const mt=E.moveTimes||[];
      if(mt.length){ const avg=mt.reduce((a,c)=>a+(c||0),0)/mt.length; paceChip.textContent=tr('平均 '+avg.toFixed(0)+' ms/手'); }
      else paceChip.textContent=tr('节奏 —');
      // 合法着法数
      const legal=(E.board&&E.board.legalTargets)||[];
      legalChip.textContent=tr('可选 '+legal.length+' 着');
    }catch(e){}
  }
  setInterval(refreshMeta, 600);

  /* 2. 人机主动求和 */
  let undoCount=0;
  function drawOffer(){
    const E=xq(); if(!E) return;
    if(E.netOn&&E.netOn()){ toast('联机提和请用房间内「提和」','err'); return; }
    if(E.onlineOver){ toast('对局已结束'); return; }
    if(!confirm('确定向 AI 提出和棋？')) return;
    E.setStatus('🤝 双方握手言和');
    safe(()=>E.recordResult('draw'));
    toast('🤝 对局判和');
  }

  /* 3. 回退到任意一手后续走（尽力实现：撤回到目标手数） */
  function continueFrom(){
    const E=xq(); if(!E||!E.engine) return;
    const pos=$('repPos'); const m=pos?(pos.textContent.match(/(\d+)/)):null;
    let idx=m?parseInt(m[1],10)-1:E.historyMoves.length-1;
    if(idx<0){ toast('还没有可回退的着法'); return; }
    try{
      const target=idx+1;
      while(E.engine.moveHistoryLength()>target) E.engine.undoMove();
      while(E.historyMoves.length>target) E.historyMoves.pop();
      E.exitReplay&&E.exitReplay();
      E.refreshBoard();
      toast('已回退到第 '+(idx+1)+' 手，可在此基础上继续对弈');
    }catch(e){ toast('回退失败：'+e.message,'err'); }
  }

  /* 4. 悔棋次数按难度限制 */
  const LIMITS={ '1':-1,'2':-1,'4':3,'6':2,'8':1,'10':1 };
  function undoLimit(){
    const depBtn=document.querySelector('.difficulty-btn.active[data-depth]');
    const dep=depBtn?depBtn.dataset.depth:'4';
    return LIMITS[dep]!=null?LIMITS[dep]:2;
  }
  let lastHistLen=0;
  setInterval(()=>{
    const E=xq(); if(!E) return;
    const len=E.historyMoves.length;
    if(len<lastHistLen-1){ undoCount=0; } // 新局 / 清盘
    else if(len===lastHistLen-1){ undoCount++; } // 一次撤回
    lastHistLen=len;
    const ub=$('undoBtn'); if(!ub) return;
    const lim=undoLimit();
    const used=lim<0?'':`（还可悔 ${Math.max(0,lim-undoCount)} 次）`;
    ub.title='撤回一手（U）'+used;
    if(lim>=0 && undoCount>=lim && len>0){ ub.disabled=true; ub.classList.add('disabled'); }
    else { ub.disabled=false; ub.classList.remove('disabled'); }
  },400);

  /* 5. 终局漏招对照（基于已有参考着法日志，标记关键出入） */
  function reviewBlunders(){
    const E=xq(); if(!E) return;
    const logs=E.logEntries||[];
    const refs=logs.filter(l=>/参考着法|AI 参考/.test(l));
    const caps=logs.filter(l=>/吃/.test(l));
    E.appendLog('📊 复盘：共 '+logs.length+' 手；参考对照 '+refs.length+' 条；吃子 '+caps.length+' 次。关键出入见上方「↳ AI 参考着法」行。');
    toast('已生成简版复盘对照');
  }

  /* ---------- 注入规则/工具按钮 ---------- */
  const toolRow=rowIn('toolGroup');
  const drawBtn=mkBtn('🤝 求和','tint-play','人机模式主动求和');
  drawBtn.addEventListener('click',drawOffer);
  const contBtn=mkBtn('⏪ 回退续走','tint-board','从复盘当前手数回退后继续对弈');
  contBtn.addEventListener('click',continueFrom);
  const reviewBtn=mkBtn('📊 复盘漏招','tint-board','对照参考着法标记出入');
  reviewBtn.addEventListener('click',reviewBlunders);
  toolRow.append(drawBtn,contBtn,reviewBtn);

  /* ======================================================================
     批次2 AI 与教学
  ====================================================================== */
  /* 6. AI 每步解说开关（教学模式）：解说以浮动弹窗卡片呈现，不再埋入棋谱记录 */
  let commentEl=null, commentTimer=0;
  function hideComment(){ if(commentEl) commentEl.classList.remove('show'); }
  function showComment(note){
    try{
      if(!commentEl){
        commentEl=document.createElement('div');
        commentEl.className='xq-comment';
        commentEl.setAttribute('role','status');
        commentEl.setAttribute('aria-live','polite');
        const ico=document.createElement('span'); ico.className='xq-comment-ico'; ico.textContent='💬';
        const txt=document.createElement('span'); txt.className='xq-comment-txt';
        const x=document.createElement('button'); x.className='xq-comment-x'; x.textContent='✕';
        x.setAttribute('aria-label','关闭解说');
        x.addEventListener('click',hideComment);
        commentEl.append(ico,txt,x);
        document.body.appendChild(commentEl);
      }
      commentEl.querySelector('.xq-comment-txt').textContent=note;
      commentEl.classList.add('show');
      clearTimeout(commentTimer);
      commentTimer=setTimeout(hideComment,4600);
    }catch(e){ /* 弹窗降级为日志 */ const E=xq(); if(E) E.appendLog('💬 解说：'+note); }
  }
  function commentaryNote(){
    const E=xq(); if(!E||!E.engine) return;
    if(!pref.commentary) return;
    const logs=E.logEntries||[];
    if(!logs.length) return;
    const last=logs[logs.length-1];
    let note='';
    if(/将/.test(last)) note='⚠️ 当前形成将军，需注意解将。';
    else if(/吃/.test(last)) note='💥 对方完成一次子力交换，注意子力对比。';
    else if(/兵|卒/.test(last)) note='♟ 兵卒推进，关注侧翼压制。';
    else note='🧭 常规推进，可观察对方阵型漏洞。';
    const box=$('logBox');
    if(box && box.dataset.lastNote!==last){ box.dataset.lastNote=last; showComment(note); }
  }
  setInterval(commentaryNote, 800);

  /* 7. AI 风格补充：防守型 / 对攻型 */
  const aiStyle=$('aiStyleSel');
  if(aiStyle){
    [['defensive','防守型'],['counter','对攻型']].forEach(([v,t])=>{
      if(!Array.from(aiStyle.options).some(o=>o.value===v)){
        const o=document.createElement('option'); o.value=v; o.textContent=t; aiStyle.appendChild(o);
      }
    });
  }

  /* 8. 残局题库分级闯关 + 经典杀法专题（本地题库，进度存本地） */
  const PUZZLES=[
    {t:'入门 · 车胜单将', fen:'9/9/9/9/9/9/4k4/9/9/3K3R1 w - - 0 1', tip:'先控中路再逼近', tier:0},
    {t:'杀法 · 马后炮', fen:'4k4/9/4N4/9/9/9/9/9/4C4/4K4 w - - 0 1', tip:'马控将路，炮后跟进', tier:1},
    {t:'杀法 · 铁门栓', fen:'4k4/9/9/9/9/9/9/9/3R5/4K4 w - - 0 1', tip:'车镇中路，配合进攻', tier:1},
    {t:'残局 · 海底捞月', fen:'3rk4/9/9/9/9/9/9/9/3R5/4K4 w - - 0 1', tip:'车帅配合从侧翼捞月', tier:2}
  ];
  const tactics=[
    {t:'马后炮', tip:'马定住将的逃路，炮在马后发射。'},
    {t:'铁门栓', tip:'车/炮镇住将门，双车或兵配合入局。'},
    {t:'海底捞月', tip:'车帅占中，沉底车从对方防线侧翼抽将。'}
  ];
  const progress=safe(()=>JSON.parse(LS.get('xq-puzzle-prog','{}')))||{};

  function buildStudyCards(){
    const list=$('cloudList'); if(!list) return;
    // 题库分级
    PUZZLES.forEach((p,i)=>{
      const done=progress['p'+i];
      const locked=p.tier>0 && !progress['p'+(i-1)] && !done;
      const card=el('div','xq-card'+(locked?' locked':''));
      const tt=el('div','xq-card-t',(done?'✅ ':'')+p.t);
      const dd=el('div','xq-card-d',p.tip);
      const b=el('button',null,locked?'🔒 未解锁':'载入习题');
      if(!locked) b.addEventListener('click',()=>{ const E=xq(); if(E) safe(()=>{E.loadFEN(p.fen); E.appendLog('🧩 '+p.t+'：'+p.tip);}); progress['p'+i]=1; LS.set('xq-puzzle-prog',JSON.stringify(progress)); });
      card.append(tt,dd,b); list.appendChild(card);
    });
    tactics.forEach(t=>{
      const card=el('div','xq-card');
      card.append(el('div','xq-card-t','📖 '+t.t), el('div','xq-card-d',t.tip));
      list.appendChild(card);
    });
  }

  /* ======================================================================
     批次3 界面与交互
  ====================================================================== */
  /* 9. 棋盘缩放按钮（记住偏好） */
  const zoomRow=rowIn('settingsGroup');
  const zoomOut=mkBtn('➖','tint-board','缩小棋盘');
  const zoomIn=mkBtn('➕','tint-board','放大棋盘');
  const zoomLbl=el('span','chip'); zoomLbl.textContent='棋盘 '+({s:'小',m:'中',l:'大'}[pref.boardZoom]||'中');
  function applyZoom(z){
    pref.boardZoom=z; LS.set('xq-board-size',z);
    const w=document.querySelector('.board-wrapper');
    if(w) w.dataset.size=z;
    zoomLbl.textContent='棋盘 '+({s:'小',m:'中',l:'大'}[z]||'中');
    const bs=$('boardSizeSel'); if(bs) bs.value=z;
    safe(()=>xq()&&xq().board&&xq().board.draw());
  }
  zoomOut.addEventListener('click',()=>applyZoom(pref.boardZoom==='l'?'m':pref.boardZoom==='m'?'s':'s'));
  zoomIn.addEventListener('click',()=>applyZoom(pref.boardZoom==='s'?'m':pref.boardZoom==='m'?'l':'l'));
  zoomRow.append(zoomOut,zoomLbl,zoomIn);

  /* 10. 紧凑 / 宽松密度 */
  const densityRow=rowIn('settingsGroup');
  const densitySel=document.createElement('select');
  densitySel.id='densitySel'; densitySel.className='mini-select'; densitySel.title='界面密度';
  [['comfortable','宽松'],['compact','紧凑']].forEach(([v,t])=>{ const o=document.createElement('option');o.value=v;o.textContent=t;densitySel.appendChild(o); });
  densitySel.value=pref.density;
  densitySel.addEventListener('change',()=>{ pref.density=densitySel.value; LS.set('xq-density',pref.density); document.body.dataset.density=pref.density; });
  document.body.dataset.density=pref.density;
  densityRow.append(densitySel);

  /* 11. 列表搜索 / 筛选 */
  const filterWrap=rowIn('dataGroup');
  const filterInput=document.createElement('input');
  filterInput.className='xq-filter'; filterInput.placeholder='🔍 搜索棋谱 / 收藏 / 题库 / 公告…';
  filterInput.addEventListener('input',()=>{
    const q=filterInput.value.trim().toLowerCase();
    document.querySelectorAll('#cloudList .xq-card,#cloudList .recent-item,#sbRankList .recent-item').forEach(n=>{
      n.style.display=(!q||n.textContent.toLowerCase().includes(q))?'':'none';
    });
  });
  filterWrap.appendChild(filterInput);

  /* 12. 空状态引导按钮 */
  const recentList=$('recentList');
  if(recentList && !recentList.querySelector('.xq-empty-cta')){
    const cta=el('div','xq-empty-cta');
    cta.textContent='还没有历史对局，先来第一局吧';
    const b=el('button',null,'开始第一局');
    b.addEventListener('click',()=>{ const E=xq(); if(E) E.newGame(); });
    cta.appendChild(b); recentList.appendChild(cta);
  }

  /* 13. 收藏 / 复制 / 点赞微动效 */
  document.addEventListener('click',e=>{
    const btn=e.target.closest('#sbCollect,#shareBtn,#exportBtn,#collectBtn');
    if(btn){ btn.classList.remove('xq-pop'); void btn.offsetWidth; btn.classList.add('xq-pop'); }
  });

  /* ======================================================================
     批次4 移动端与触控
  ====================================================================== */
  /* 14. 走子模式选择（点选 / 拖拽） */
  const modeRow=rowIn('settingsGroup');
  const modeSel=document.createElement('select');
  modeSel.id='modeSel'; modeSel.className='mini-select'; modeSel.title='走子方式';
  [['tap','点选走子'],['drag','拖拽走子']].forEach(([v,t])=>{ const o=document.createElement('option');o.value=v;o.textContent=t;modeSel.appendChild(o); });
  modeSel.value=pref.moveMode;
  modeSel.addEventListener('change',()=>{ pref.moveMode=modeSel.value; LS.set('xq-move-mode',pref.moveMode); });
  modeRow.append(modeSel);

  /* 15. 屏幕常亮开关 */
  let wakeLock=null;
  const wakeRow=rowIn('settingsGroup');
  const wakeBtn=mkBtn('🔆 保持常亮','tint-board');
  async function toggleWake(){
    try{
      if(!('wakeLock' in navigator)){ toast('当前浏览器不支持屏幕常亮','err'); return; }
      if(wakeLock){ await wakeLock.release(); wakeLock=null; wakeBtn.textContent='🔆 保持常亮'; }
      else { wakeLock=await navigator.wakeLock.request('screen'); wakeBtn.textContent='🌙 已常亮'; toast('对局时屏幕保持常亮'); }
    }catch(e){ toast('常亮开启失败：'+e.message,'err'); }
  }
  wakeBtn.addEventListener('click',toggleWake);
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'&&wakeLock){ /* 重新申请 */ } });
  wakeRow.appendChild(wakeBtn);

  /* 16. 底部固定操作条（拇指可达） */
  const bar=el('div','xq-bottombar');
  [['↩ 撤回','undoBtn'],['⟳ 新局','resetBtn'],['💡 提示','hintBtn'],['⏮ 复盘','repPrev']].forEach(([t,id])=>{
    const b=el('button',null,t);
    b.addEventListener('click',()=>{ const src=$(id); if(src) src.click(); });
    bar.appendChild(b);
  });
  document.body.appendChild(bar);

  /* ======================================================================
     批次5 联机对战
  ====================================================================== */
  /* 17. 语音输入入口（在线聊天） */
  const chatRow=$('netChatRow')||document.querySelector('.net-chatrow');
  if(chatRow){
    const voice=el('button','voice','🎤'); voice.title='语音输入'; voice.type='button';
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(SR){
      const rec=new SR(); rec.lang='zh-CN'; rec.interimResults=false;
      voice.addEventListener('click',()=>{
        try{ rec.start(); }catch(e){}
      });
      rec.onresult=ev=>{ const inp=$('netChatInput'); if(inp){ inp.value=(ev.results[0][0].transcript||''); inp.focus(); } };
      rec.onerror=()=>toast('语音识别不可用','err');
    } else voice.disabled=true;
    chatRow.appendChild(voice);
  }

  /* 18. 按房间自动匹配（前端：挑一个开放房间加入） */
  const netLobby=$('netLobbyBtn');
  if(netLobby){
    const matchBtn=mkBtn('🎯 快速匹配','tint-net','自动挑一个开放房间加入');
    matchBtn.addEventListener('click',()=>{
      netLobby.click();
      setTimeout(()=>{
        const room=document.querySelector('#netList .room-item,#netList [data-code],#netList button');
        if(room) room.click(); else toast('暂无可加入的房间，请稍后再试','err');
      },600);
    });
    const ng=$('netGroup'); if(ng){ const r=el('div','difficulty-row'); r.appendChild(matchBtn); ng.appendChild(r); }
  }

  /* 19. 段位 / 星级（按本地战绩推导） */
  function stars(){
    const E=xq(); if(!E||!E.stats) return 0;
    const s=E.stats; const tot=(s.win||0)+(s.lose||0)+(s.draw||0);
    if(tot<5) return 1;
    const rate=(s.win||0)/tot;
    return Math.max(1,Math.min(5,1+Math.round(rate*4)));
  }
  setInterval(()=>{
    const badge=$('streakBadge'); if(!badge) return;
    const n=stars();
    badge.textContent='⭐'.repeat(n)+'☆'.repeat(5-n);
  },1000);

  /* 20. 聊天敏感词前端过滤 + 举报入口 */
  const BANNED=['广告','加微信','赌博','作弊'];
  function sanitize(t){ let out=t||''; BANNED.forEach(w=>{ out=out.replace(new RegExp(w,'g'),'***'); }); return out; }
  const chatLog=$('netChatLog');
  if(chatLog){
    const obs=new MutationObserver(()=>{
      Array.from(chatLog.children).forEach(c=>{
        if(c.dataset.san) return;
        c.textContent=sanitize(c.textContent); c.dataset.san='1';
      });
    });
    obs.observe(chatLog,{childList:true,subtree:true});
    const rep=el('div','xq-report','⚑ ');
    const rb=el('button',null,'举报违规消息');
    rb.addEventListener('click',()=>toast('举报已记录（前端），请管理员复核'));
    rep.appendChild(rb); chatLog.parentNode&&chatLog.parentNode.appendChild(rep);
  }

  /* ======================================================================
     批次6 云端与数据
  ====================================================================== */
  /* 21. 战绩简表（胜负走势 / 连胜） */
  function buildStatsChart(){
    const E=xq(); if(!E||!E.stats) return;
    const s=E.stats;
    const box=$('statsBox'); if(!box||box.dataset.chart) return;
    box.dataset.chart='1';
    const chart=el('div','xq-card');
    chart.append(el('div','xq-card-t','📈 战绩概览'),
      el('div','xq-card-d',tr(`胜 ${s.win||0} · 负 ${s.lose||0} · 和 ${s.draw||0} · 连胜 ${s.streak||0}（最佳 ${s.bestStreak||0}）`)));
    box.parentNode.insertBefore(chart,box.nextSibling);
  }
  setInterval(buildStatsChart,1200);

  /* 22. 导出纯文本棋谱 / FEN 合集 */
  function exportPlain(){
    const E=xq(); if(!E) return;
    const logs=E.logEntries||[];
    const fen=safe(()=>E.engine&&JSON.parse(E.engine.getBoard()).fen)||'';
    const text=['中国象棋棋谱','生成时间：'+new Date().toLocaleString(),'当前 FEN：'+fen,'',...logs].join('\n');
    const blob=new Blob([text],{type:'text/plain;charset=utf-8'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='象棋棋谱.txt'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    toast('📄 纯文本棋谱已导出');
  }
  const expRow=rowIn('dataGroup');
  const plainBtn=mkBtn('📄 纯文本谱','tint-cloud','导出中文记谱纯文本');
  plainBtn.addEventListener('click',exportPlain);
  expRow.appendChild(plainBtn);

  /* 23. 分享短链（带局面） */
  function shareLink(){
    const E=xq(); if(!E) return;
    const fen=safe(()=>E.engine&&JSON.parse(E.engine.getBoard()).fen)||'';
    const url=location.origin+location.pathname+(fen?('#fen='+encodeURIComponent(fen)):'');
    const done=()=>toast('🔗 分享链接已复制');
    if(navigator.clipboard) navigator.clipboard.writeText(url).then(done,()=>toast(url));
    else toast(url);
  }
  const shareRow=rowIn('dataGroup');
  const linkBtn=mkBtn('🔗 分享链接','tint-cloud','复制带局面的短链');
  linkBtn.addEventListener('click',shareLink);
  shareRow.appendChild(linkBtn);

  /* 24. 每日一题 + 连续打卡 */
  const DAILY=[
    {t:'今日一题 · 先控中路',fen:'4k4/9/9/9/9/9/9/9/3R5/4K4 w - - 0 1',tip:'用车占中，再找抽将机会'},
    {t:'今日一题 · 马炮兵配合',fen:'4k4/9/4N4/9/9/9/9/9/4C4/4K4 w - - 0 1',tip:'先马后炮的典型路线'}
  ];
  function dailyPuzzle(){
    const d=new Date(); const idx=(d.getFullYear()*372+d.getMonth()*31+d.getDate())%DAILY.length;
    const p=DAILY[idx];
    const today=d.toDateString();
    const streak=LS.get('xq-daily-streak','0');
    const last=LS.get('xq-daily-last','');
    if(last!==today){ LS.set('xq-daily-last',today); LS.set('xq-daily-streak',String(+streak+1)); }
    const E=xq(); if(E) safe(()=>E.loadFEN(p.fen));
    toast('📅 每日一题（连续打卡 '+LS.get('xq-daily-streak','1')+' 天）：'+p.tip);
  }
  const dailyRow=rowIn('dataGroup');
  const dailyBtn=mkBtn('📅 每日一题','tint-cloud','按日期推送残局');
  dailyBtn.addEventListener('click',dailyPuzzle);
  dailyRow.appendChild(dailyBtn);

  /* ======================================================================
     批次7 工程 / 安全 / 本地化
  ====================================================================== */
  /* 25. 棋盘完整键盘可达：方向键选格 / 回车确认 / Esc 取消 */
  let kbSq=-1;
  document.addEventListener('keydown',e=>{
    const tag=(document.activeElement&&document.activeElement.tagName)||'';
    if(/input|textarea|select/i.test(tag)) return;
    const E=xq(); if(!E||!E.board) return;
    const cv=E.board.canvas; if(!cv) return;
    const keys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Escape'];
    if(!keys.includes(e.key)) return;
    e.preventDefault();
    if(kbSq<0) kbSq=(E.board.selectedSq>=0?E.board.selectedSq:40);
    const f=kbSq%9, r=Math.floor(kbSq/9);
    if(e.key==='ArrowUp') kbSq=Math.max(0,kbSq-9);
    else if(e.key==='ArrowDown') kbSq=Math.min(80,kbSq+9);
    else if(e.key==='ArrowLeft') kbSq=Math.max(0,kbSq-1);
    else if(e.key==='ArrowRight') kbSq=Math.min(80,kbSq+1);
    else if(e.key==='Escape'){ E.board.clearSelection(); E.board.cursorSq=-1; kbSq=-1; E.board.draw(); return; }
    else if(e.key==='Enter'){
      const rect=cv.getBoundingClientRect();
      const pt=E.board.sqToCanvas?E.board.sqToCanvas(kbSq):null;
      if(pt){
        const ev=new MouseEvent('click',{clientX:rect.left+pt.x,clientY:rect.top+pt.y,bubbles:true});
        cv.dispatchEvent(ev);
      }
      return;
    }
    // 方向键：若已有选中格则把目标格设为候选，否则选中己方棋子
    const legal=E.board.legalTargets||[];
    if(E.board.selectedSq>=0 && legal.includes(kbSq)){
      const rect=cv.getBoundingClientRect(); const pt=E.board.sqToCanvas(kbSq);
      if(pt) cv.dispatchEvent(new MouseEvent('click',{clientX:rect.left+pt.x,clientY:rect.top+pt.y,bubbles:true}));
    } else {
      const pc=E.engine.board[kbSq];
      if(pc){
        const legal=JSON.parse(E.engine.getLegalMovesFrom(kbSq));
        E.board.setSelected(kbSq, legal);
        const eats=legal.filter(t=>E.engine.board[t]!==0).length;
        if(E.setStatus) E.setStatus(`可走 ${legal.length} 步${eats ? ` · 可吃 ${eats}` : ''}`);
      }
    }
    E.board.cursorSq=kbSq; E.board.draw();
    cv.focus&&cv.focus();
  });

  /* 26. 界面文案语言表（预留繁中 / 英文，默认简中） */
  const I18N={
    zh:{ onboard:'入门：先选「难度」和「先后手」，点棋子即可走子；不确定时按 💡 提示。' },
    en:{ onboard:'Pick a level and side, tap a piece to move; tap 💡 for a hint.' },
    zhH:{ onboard:'入門：先選「難度」和「先後手」，點棋子即可走子；不確定時按 💡 提示。' }
  };
  const langRow=rowIn('settingsGroup');
  const langSel=document.createElement('select'); langSel.id='langSel'; langSel.className='mini-select'; langSel.title='界面语言（预留）';
  [['zh','简体中文'],['zhH','繁體中文'],['en','English']].forEach(([v,t])=>{ const o=document.createElement('option');o.value=v;o.textContent=t;langSel.appendChild(o); });
  langSel.value=pref.lang;
  langSel.addEventListener('change',()=>{ pref.lang=langSel.value; LS.set('xq-lang',pref.lang); applyLang(); });
  function applyLang(){ const h=$('onboardHint'); if(h&&I18N[pref.lang]) h.textContent=I18N[pref.lang].onboard; }
  langRow.appendChild(langSel); applyLang();

  /* 27. 隐私说明展开 */
  const priv=document.querySelector('.privacy');
  if(priv && !priv.querySelector('details')){
    const d=document.createElement('details');
    d.innerHTML='<summary>隐私与数据说明</summary>'+
      '<div style="margin-top:4px">本机战绩、昵称、未完成对局保存在浏览器本地；登录后云端仅保存战绩、收藏与棋谱。联机仅传输走子、昵称与聊天内容。可在「云端存档」内导出或注销删除个人数据。前端不存储任何服务端密钥。</div>';
    priv.appendChild(d);
  }

  /* 28. 偏好多端同步：登录后把本地偏好上传 accounts.prefs，登录后回读并应用（兜底到本地） */
  function currentPrefs(){ return { density:pref.density, boardSize:pref.boardZoom, moveMode:pref.moveMode, commentary:pref.commentary, lang:pref.lang }; }
  function applyCloudPrefs(p){
    if(!p) return;
    if(p.density){ pref.density=p.density; LS.set('xq-density',p.density); document.body.dataset.density=p.density; const ds=$('densitySel'); if(ds) ds.value=p.density; }
    if(p.boardSize){ applyZoom(p.boardSize); }
    if(p.moveMode){ pref.moveMode=p.moveMode; LS.set('xq-move-mode',p.moveMode); const ms=$('modeSel'); if(ms) ms.value=p.moveMode; }
    if(p.commentary!=null){ pref.commentary=!!p.commentary; LS.set('xq-commentary', pref.commentary?'1':'0'); }
    if(p.lang){ pref.lang=p.lang; LS.set('xq-lang',p.lang); const ls=$('langSel'); if(ls) ls.value=p.lang; }
  }
  let lastUploaded='';
  function pushPrefs(){
    if(!(window.SB&&SB.isAuthed&&SB.isAuthed())) return;
    const json=JSON.stringify(currentPrefs());
    if(json===lastUploaded) return;
    lastUploaded=json;
    SB.savePreferences(currentPrefs(),()=>{});
  }
  function pullPrefs(){ if(!(window.SB&&SB.loadPreferences)) return; SB.loadPreferences((err,p)=>{ if(!err&&p) applyCloudPrefs(p); }); }
  setInterval(()=>{
    const E=xq(); if(!E||!E.stats) return;
    try{ E.stats.preferences=currentPrefs(); }catch(e){}
    pushPrefs();
  },2000);
  pullPrefs();
  document.addEventListener('xq-auth', pullPrefs);

  /* 29. 新手三步引导（首局后关闭提示） */
  setInterval(()=>{
    const E=xq(); if(!E) return;
    const s=E.stats;
    const h=$('onboardHint'); if(!h) return;
    const tot=(s.win||0)+(s.lose||0)+(s.draw||0);
    h.style.display=tot>=3?'none':'';
  },1500);

  /* 30. 题库卡片首次进入抽屉时构建 */
  const origOpen=window.XQ;
  setInterval(()=>{
    const list=$('cloudList');
    if(list && list.dataset.cards!=='1' && list.children.length<=1){ list.dataset.cards='1'; buildStudyCards(); }
  },1000);

  /* 31. 联机请求同意倒计时（15 秒未答复自动拒绝） */
  let askTimer=null, askRemain=0;
  const askBox=$('netAsk'), askText=$('netAskText'), askNo=$('netAskNo');
  if(askBox&&askText){
    const cd=document.createElement('span'); cd.id='netAskCd'; cd.style.marginLeft='6px'; askText.parentNode.insertBefore(cd,askText.nextSibling);
    setInterval(()=>{
      const visible=askBox.style.display!=='none';
      if(visible&&!askTimer){
        askRemain=15; askTimer=setInterval(()=>{
          askRemain--;
          if(cd) cd.textContent=askRemain>0?`（${askRemain}s）`:'（已超时）';
          if(askRemain<=0){ clearInterval(askTimer); askTimer=null; if(askNo) askNo.click(); }
        },1000);
      } else if(!visible&&askTimer){ clearInterval(askTimer); askTimer=null; if(cd) cd.textContent=''; }
    },500);
  }

  /* 32. 换设备 / 刷新后续上未完成对局提示 */
  setTimeout(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem('xq_game_v1')||'null');
      if(Array.isArray(saved)&&saved.length){ toast('♻️ 已为你续上未完成对局（'+saved.length+' 手）'); }
    }catch(e){}
  },1200);

  /* ---------- 初始化 ---------- */
  applyZoom(pref.boardZoom);
})();
