/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

/* ===== UI 增强层：折叠分组 / 终局弹窗 / 复盘滑杆 / 筹码 / 快捷键 / 偏好持久化 ===== */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const LS = {
    get(k,d){ try{ const v=localStorage.getItem(k); return v==null?d:v; }catch(e){ return d; } },
    set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
  };

  /* 1. 分组可折叠 + 状态持久化 + 当前组高亮 */
  const groups = Array.from(document.querySelectorAll('.control-group'));
  groups.forEach(g=>{
    const head = g.querySelector(':scope > div');
    if(!head) return;
    head.classList.add('group-head');
    let chev = head.querySelector('.chev');
    if(!chev){ chev=document.createElement('span'); chev.className='chev'; chev.textContent='▾'; head.appendChild(chev); }
    let body = g.querySelector(':scope > .group-body');
    if(!body){
      body=document.createElement('div'); body.className='group-body';
      while(g.children.length>1) body.appendChild(g.children[1]);
      g.appendChild(body);
    }
    const key='xq-collapsed-'+(g.id||'g');
    const primary=['sideGroup','diffGroup'];
    let collapsed;
    const raw=LS.get(key,null);
    collapsed = raw==null ? !primary.includes(g.id) : raw==='1';
    if(collapsed) g.classList.add('collapsed');
    head.addEventListener('click', ()=>{
      g.classList.toggle('collapsed');
      LS.set(key, g.classList.contains('collapsed')?'1':'0');
    });
    g.addEventListener('click', e=>{
      if(e.target.closest('button')){
        groups.forEach(x=>x.classList.remove('active-group'));
        g.classList.add('active-group');
      }
    });
  });

  /* 2. 难度一句话说明（tooltip） */
  const diffDesc = { '入门':'随机走子，适合刚上手', '简单':'浅层搜索，偶有失误', '中等':'深度 4，常规水平', '困难':'深度 6，思路稳健', '大师':'深度 8，较强水平', '极强':'深度 10，全力搜算' };
  document.querySelectorAll('[data-depth]').forEach(b=>{
    const n=b.dataset.name; if(diffDesc[n]) b.title=diffDesc[n];
  });

  /* 3. 密码眼睛 + 回车提交 */
  const pw=$('sbPw'), eye=$('sbPwEye');
  if(eye&&pw){
    eye.addEventListener('click',()=>{
      const show=pw.type==='password';
      pw.type=show?'text':'password';
      eye.textContent=show?'🙈':'👁';
      eye.title=show?'隐藏密码':'显示密码';
      pw.focus();
    });
  }
  function enterSubmit(inpId, btnId){
    const inp=$(inpId), b=$(btnId); if(!inp||!b)return;
    inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); b.click(); }});
  }
  enterSubmit('sbEmail','sbLogin'); enterSubmit('sbPw','sbLogin'); enterSubmit('sbPw','sbSignup');

  /* 3b. 输入框错误红框：失焦/输入即清除，提交时按邮箱、密码校验标记 */
  const emailEl=$('sbEmail'), pwEl=$('sbPw');
  function markField(el, bad){ if(el) el.classList.toggle('input-err', !!bad); }
  [emailEl,pwEl].forEach(el=>{ if(el) el.addEventListener('input',()=>markField(el,false)); });
  function validateCreds(e){
    let ok=true;
    const em=(emailEl?emailEl.value||'':'').trim(), pw=pwEl?pwEl.value||'':'';
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){ markField(emailEl,true); ok=false; }
    if(pw.length<6){ markField(pwEl,true); ok=false; }
    if(!ok && e) e.stopImmediatePropagation();
    return ok;
  }
  ['sbLogin','sbSignup'].forEach(id=>{ const b=$(id); if(b) b.addEventListener('click', validateCreds); });

  /* 4. 危险操作二次确认：本监听先于 NET 绑定，取消时拦截后续动作 */
  function confirmDanger(id, msg){
    const el=$(id); if(!el) return;
    el.addEventListener('click', e=>{
      if(!window.confirm(msg)){ e.stopImmediatePropagation(); e.preventDefault(); }
    });
  }
  confirmDanger('netResign','确定认输并结束当前对局？');
  confirmDanger('netLeave','确定离开当前房间？未走完的对局将不计入成绩。');

  /* 5. 终局结果弹窗 */
  const modal=$('endModal'), mDesc=$('endModalDesc');
  if(modal){
    const newBtn=$('endNew'), replayBtn=$('endReplay');
    if(newBtn) newBtn.addEventListener('click', ()=>{ modal.classList.remove('show'); if(window.XQ) XQ.newGame(); });
    if(replayBtn) replayBtn.addEventListener('click', ()=>{ modal.classList.remove('show'); if(window.XQ){ XQ.exitReplay(); XQ.refreshBoard(); } });
    modal.addEventListener('click', e=>{ if(e.target===modal) modal.classList.remove('show'); });
  }
  let modalShown='';
  setInterval(()=>{
    const st=$('statusBox'); if(!st||!modal) return;
    const t=(st.textContent||'').trim();
    if(t.includes('🏁')){ if(modalShown!==t){ modalShown=t; if(mDesc) mDesc.textContent=t; modal.classList.add('show'); } }
    else modalShown='';
  },600);

  /* 6. AI 思考 / 等待对手时状态条转圈 */
  setInterval(()=>{
    const st=$('statusBox'); if(!st) return;
    const t=(st.textContent||'');
    const busy=/思考中|等待对手|AI/.test(t) && !/被将军|轮到你/.test(t);
    st.classList.toggle('thinking', busy);
  },500);

  /* 7. 复盘进度条联动 */
  const slider=$('repSlider');
  function syncSlider(){
    if(!slider||!window.XQ) return;
    const total=XQ.historyMoves.length;
    slider.max=total;
    const pos=$('repPos'); const m=pos?(pos.textContent.match(/(\d+)/)):null;
    slider.value=m?Math.min(+m[1],total):total;
  }
  if(slider) slider.addEventListener('input', ()=>{ if(window.XQ) XQ.replayTo(Math.max(0,+slider.value-1)); });
  setInterval(syncSlider,400);

  /* 8. 被吃棋子筹码（按兵种排列 + 子力价值） */
  // 类型(pt): 1 车 2 仕/士 3 炮/砲 4 兵/卒 5 马 6 相/象 7 帅/将
  const VAL=[0,90,20,45,10,40,20,0];
  const RED=['','车','仕','炮','兵','马','相','帅'];
  const BLACK=['','车','士','砲','卒','马','象','将'];
  const INIT=[0,2,2,2,5,2,2,1];
  function renderChips(){
    if(!window.XQ||!XQ.engine) return;
    const b=XQ.engine.board;
    const on=[[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]];
    for(const pc of b){ if(pc==null||pc<0) continue; on[pc>>3][pc&7]++; }
    let capBlack=[], capRed=[], vB=0, vR=0;
    for(let t=1;t<=7;t++){
      let m=INIT[t]-on[1][t]; for(let i=0;i<m;i++){ capBlack.push(BLACK[t]); vB+=VAL[t]; }
      m=INIT[t]-on[0][t]; for(let i=0;i<m;i++){ capRed.push(RED[t]); vR+=VAL[t]; }
    }
    const box=$('capChips'); if(!box) return;
    box.innerHTML='🟥 已吃对方：'+(capBlack.join('')||'—')+' <b>'+vB+'</b> 分　｜　⬛ 我方损失：'+(capRed.join('')||'—')+' <b>'+vR+'</b> 分';
  }
  setInterval(renderChips,500);

  /* 9. 棋盘尺寸 / 字号 / 动画档位 + 持久化 */
  const wrapper=document.querySelector('.board-wrapper');
  const bs=$('boardSizeSel'), fs=$('fontSizeSel'), anim=$('animSel');
  function applyPrefs(){
    const s=LS.get('xq-board-size','m'); if(wrapper) wrapper.dataset.size=s; if(bs) bs.value=s;
    const f=LS.get('xq-font','normal'); document.body.dataset.font=f; if(fs) fs.value=f;
    const a=LS.get('xq-anim','1'); if(anim) anim.value=a;
    document.body.classList.remove('anim-slow','anim-fast','no-anim');
    if(a==='slow') document.body.classList.add('anim-slow');
    else if(a==='fast') document.body.classList.add('anim-fast');
    else if(a==='0') document.body.classList.add('no-anim');
  }
  applyPrefs();
  if(bs) bs.addEventListener('change',()=>{ LS.set('xq-board-size',bs.value); if(wrapper) wrapper.dataset.size=bs.value; });
  if(fs) fs.addEventListener('change',()=>{ LS.set('xq-font',fs.value); document.body.dataset.font=fs.value; });
  if(anim) anim.addEventListener('change',()=>{ LS.set('xq-anim',anim.value); applyPrefs(); });

  /* 10. 键盘快捷键 U 撤回 / R 新局（←/→ 复盘由引擎自带） */
  document.addEventListener('keydown',e=>{
    const tag=(document.activeElement&&document.activeElement.tagName)||'';
    if(/input|textarea|select/i.test(tag)) return;
    if(!window.XQ) return;
    if(e.key==='u'||e.key==='U'){ e.preventDefault(); XQ.undoMove(); }
    else if(e.key==='r'||e.key==='R'){ e.preventDefault(); XQ.newGame(); }
  });
  const tips={ undoBtn:'撤回一手（U）', resetBtn:'新游戏（R）', repPrev:'上一手（←）', repNext:'下一手（→）' };
  Object.keys(tips).forEach(id=>{ const el=$(id); if(el) el.title=tips[id]; });

  /* 11. 鼠标悬停棋子描边（等待引擎就绪后绑定） */
  function bindHover(){
    if(!window.XQ||!XQ.board||!XQ.board.canvas) return;
    const cv=XQ.board.canvas;
    cv.addEventListener('mousemove', ev=>{
      const rect=cv.getBoundingClientRect();
      const sq=XQ.board.canvasToSq(ev.clientX-rect.left, ev.clientY-rect.top);
      if(XQ.board.hoverSq!==sq){ XQ.board.hoverSq=sq; XQ.board.draw(); }
    });
    cv.addEventListener('mouseleave', ()=>{ if(XQ.board.hoverSq>=0){ XQ.board.hoverSq=-1; XQ.board.draw(); } });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', bindHover); else bindHover();

  /* 12. 登录错误提示加入 aria-live */
  const sbStatus=$('sbStatus');
  if(sbStatus){ sbStatus.setAttribute('aria-live','assertive'); sbStatus.setAttribute('role','alert'); }

  /* 13. 全局 toast：日志中的结果提示上浮展示 */
  const toastBox=$('uiToast');
  function toast(msg, kind){
    if(!toastBox) return;
    const t=document.createElement('div');
    t.className='ui-toast'+(kind?' '+kind:'');
    t.textContent=__tr(msg);
    toastBox.appendChild(t);
    setTimeout(()=>{ t.style.opacity='0'; t.style.transition='opacity .2s'; setTimeout(()=>t.remove(),220); }, 2600);
  }
  window.XQToast=toast;
  function hookAppendLog(){
    if(!window.XQ||!XQ.appendLog||XQ._toastHooked) return;
    const orig=XQ.appendLog;
    XQ.appendLog=function(msg){
      orig.call(this,msg);
      if(/✅|⭐|📤|🗑|📂|🧩|成功|失败|⚠️|✕|已收藏|已导出/.test(msg)) toast(msg, /失败|⚠️|✕/.test(msg)?'err':'ok');
    };
    XQ._toastHooked=true;
  }
  setInterval(hookAppendLog, 400);

  /* 14. 异步按钮 loading 态 */
  function busy(btn, ms){
    if(!btn||btn.disabled) return;
    const old=btn.textContent; btn.disabled=true; btn.textContent='…';
    setTimeout(()=>{ btn.disabled=false; btn.textContent=old; }, ms||1200);
  }
  ['sbPush','sbPull','sbLogin','sbSignup','sbGithub','sbRank'].forEach(id=>{
    const b=$(id); if(b) b.addEventListener('click', ()=>busy(b));
  });

  /* 15. 次要列表抽屉化 */
  const drawer=$('panelDrawer'), drawerBody=$('drawerBody'), drawerMask=$('drawerMask'), drawerTitle=$('drawerTitle');
  const parked={};
  function openDrawer(title, listId){
    const list=$(listId); if(!list||!drawerBody) return;
    if(!parked[listId]) parked[listId]={parent:list.parentNode, next:list.nextSibling};
    drawerTitle.textContent=title;
    drawerBody.appendChild(list);
    list.style.display='';
    drawer.classList.add('show'); drawerMask.classList.add('show');
  }
  function closeDrawer(){
    drawer.classList.remove('show'); drawerMask.classList.remove('show');
    Object.keys(parked).forEach(id=>{
      const p=parked[id], list=$(id);
      if(list){ if(p.next) p.parent.insertBefore(list,p.next); else p.parent.appendChild(list); }
    });
  }
  const dc=$('drawerClose'); if(dc) dc.addEventListener('click',closeDrawer);
  if(drawerMask) drawerMask.addEventListener('click',closeDrawer);
  const drawerMap=[
    ['cloudGamesBtn','cloudList','云端棋谱'],
    ['collectBtn','cloudList','收藏局面'],
    ['puzzleListBtn','cloudList','题库'],
    ['announceBtn','cloudList','公告'],
    ['sbRank','sbRankList','排行榜']
  ];
  drawerMap.forEach(([bid,lid,title])=>{ const b=$(bid); if(b) b.addEventListener('click',()=>openDrawer(title,lid)); });

  /* 16. 移动端标签页：对弈 / 工具 / 云端 */
  const tabGroups={ play:['sideGroup','diffGroup','netGroup','netRoomCtl'], tool:['toolGroup','dataGroup'], cloud:['sbGroup'] };
  const tabBtns=document.querySelectorAll('.mobile-tabs button');
  function applyTab(tab){
    document.querySelectorAll('.sidebar .control-group').forEach(g=>{
      g.classList.toggle('mobile-hidden', !tabGroups[tab].includes(g.id));
    });
  }
  tabBtns.forEach(btn=>{
    btn.addEventListener('click',()=>{
      tabBtns.forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      applyTab(btn.dataset.tab);
    });
  });
  applyTab('play');
})();
