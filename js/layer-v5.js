/* 由 index.html 内联脚本自动切片生成；请勿手改头部，逻辑见原工程。 */

/* ============================================================================
   v5 补全层：多语言 / 开局名称 / 知识库 / 段位 / 棋谱标注 / 重连状态 / 列表窗口化
   纯前端叠加，存在性守卫；后端列与 RPC 见 supabase-schema-v5.sql。
============================================================================ */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const LS = {
    get(k,d){ try{ const v=localStorage.getItem(k); return v==null?d:v; }catch(e){ return d; } },
    set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
  };
  function toast(m,k){ if(window.XQToast) XQToast(m,k); }
  function xq(){ return window.XQ; }

  /* ---------------- 1. 全量多语言（简中 / 繁中 / English） ---------------- */
  const DICT = {
    '↩ 撤回一手':       { zhH:'↩ 撤回一手', en:'↩ Undo' },
    '⟳ 新游戏':         { zhH:'⟳ 新遊戲', en:'⟳ New Game' },
    '⏮ 上一手':         { zhH:'⏮ 上一手', en:'⏮ Previous' },
    '下一手 ⏭':         { zhH:'下一手 ⏭', en:'Next ⏭' },
    '▶ 自动':           { zhH:'▶ 自動', en:'▶ Auto' },
    '中国象棋':         { zhH:'中國象棋', en:'Chinese Chess' },
    '完整棋规 · 分级 AI 搜索 · 浏览器直接对弈': { zhH:'完整棋規 · 分級 AI 搜尋 · 瀏覽器直接對弈', en:'Full rules · tiered AI · play in browser' },
    '入门：先选「难度」和「先后手」，点棋子即可走子；不确定时按 💡 提示。': { zhH:'入門：先選「難度」和「先後手」，點棋子即可走子；不確定時按 💡 提示。', en:'Begin: pick level and side, tap a piece to move; tap 💡 for a hint.' },
    '对弈':             { zhH:'對弈', en:'Play' },
    '工具':             { zhH:'工具', en:'Tools' },
    '云端':             { zhH:'雲端', en:'Cloud' },
    '先后手':           { zhH:'先後手', en:'Side' },
    '🔴 你执红先行':    { zhH:'🔴 你執紅先行', en:'🔴 You play Red first' },
    '🔴 你执红':        { zhH:'🔴 你執紅', en:'🔴 Red' },
    '⚫ 你执黑':        { zhH:'⚫ 你執黑', en:'⚫ Black' },
    '难度':             { zhH:'難度', en:'Level' },
    '入门':             { zhH:'入門', en:'Beginner' },
    '简单':             { zhH:'簡單', en:'Easy' },
    '中等':             { zhH:'中等', en:'Normal' },
    '困难':             { zhH:'困難', en:'Hard' },
    '大师':             { zhH:'大師', en:'Master' },
    '极强':             { zhH:'極強', en:'Expert' },
    '初级':             { zhH:'初級', en:'Novice' },
    '高级':             { zhH:'高級', en:'Advanced' },
    '特级大师':         { zhH:'特級大師', en:'Grandmaster' },
    '段位 · ':          { zhH:'段位 · ', en:'Rank · ' },
    '隐私与数据说明':   { zhH:'隱私與資料說明', en:'Privacy & data' },
    '本机战绩、昵称、未完成对局保存在浏览器本地；登录后云端仅保存战绩、收藏与棋谱。联机仅传输走子、昵称与聊天内容。可在「云端存档」内导出或注销删除个人数据。前端不存储任何服务端密钥。': { zhH:'本機戰績、暱稱、未完成對局儲存在瀏覽器本地；登入後雲端僅儲存戰績、收藏與棋譜。聯機僅傳輸走子、暱稱與聊天內容。可在「雲端存檔」內匯出或註銷刪除個人資料。前端不儲存任何伺服器端金鑰。', en:'Your stats, nickname and unfinished games stay in this browser. After sign-in, the cloud stores only stats, bookmarks and games. Online play moves only pieces, nickname and chat. Export or erase your data in Cloud Archive. No server secret is stored on the front end.' },
    '👁 观战模式 · ': { zhH:'👁 觀戰模式 · ', en:'👁 Spectating · ' },
    '🔴 先手':          { zhH:'🔴 先手', en:'🔴 Red first' },
    '⚫ 后手':          { zhH:'⚫ 後手', en:'⚫ Black second' },
    '等待对手加入…':   { zhH:'等待對手加入…', en:'Waiting for opponent…' },
    '轮到你':          { zhH:'輪到你', en:'Your turn' },
    '等待对手…':       { zhH:'等待對手…', en:'Waiting for opponent…' },
    '对手: 等待对手加入…': { zhH:'對手: 等待對手加入…', en:'Opponent: waiting…' },
    '状态: ':          { zhH:'狀態: ', en:'Status: ' },
    '延迟: ':          { zhH:'延遲: ', en:'Latency: ' },
    '设置':             { zhH:'設置', en:'Settings' },
    '🪵 木纹':          { zhH:'🪵 木紋', en:'🪵 Wood' },
    '🫧 简约蓝':        { zhH:'🫧 簡約藍', en:'🫧 Blue' },
    '🌙 暗夜':          { zhH:'🌙 暗夜', en:'🌙 Dark' },
    '📜 宣纸':          { zhH:'📜 宣紙', en:'📜 Paper' },
    '🔊 音效开关':      { zhH:'🔊 音效開關', en:'🔊 Sound' },
    '慢动画':           { zhH:'慢動畫', en:'Slow' },
    '标准动画':         { zhH:'標準動畫', en:'Normal' },
    '快动画':           { zhH:'快動畫', en:'Fast' },
    '关闭动画':         { zhH:'關閉動畫', en:'Off' },
    '让子：无':         { zhH:'讓子：無', en:'No handicap' },
    '让一马':           { zhH:'讓一馬', en:'Give knight' },
    '让双马':           { zhH:'讓雙馬', en:'Give two knights' },
    '让一炮':           { zhH:'讓一炮', en:'Give cannon' },
    '🖼 棋盘皮肤':      { zhH:'🖼 棋盤皮膚', en:'🖼 Board skin' },
    '棋盘：中':         { zhH:'棋盤：中', en:'Board: M' },
    '棋盘：小':         { zhH:'棋盤：小', en:'Board: S' },
    '棋盘：大':         { zhH:'棋盤：大', en:'Board: L' },
    '字号：标准':       { zhH:'字號：標準', en:'Font: Normal' },
    '字号：大':         { zhH:'字號：大', en:'Font: Large' },
    '棋盘与工具':       { zhH:'棋盤與工具', en:'Board & Tools' },
    '🔄 翻转视角':      { zhH:'🔄 翻轉視角', en:'🔄 Flip' },
    '◐ 高对比':         { zhH:'◐ 高對比', en:'◐ Contrast' },
    '🖼 存图':           { zhH:'🖼 存圖', en:'🖼 Save image' },
    '楷体':             { zhH:'楷體', en:'Kai' },
    '宋体':             { zhH:'宋體', en:'Song' },
    '黑体':             { zhH:'黑體', en:'Hei' },
    '隶书':             { zhH:'隸書', en:'Li' },
    '均衡型':           { zhH:'均衡型', en:'Balanced' },
    '进攻型':           { zhH:'進攻型', en:'Aggressive' },
    '稳健型':           { zhH:'穩健型', en:'Solid' },
    '防守型':           { zhH:'防守型', en:'Defensive' },
    '对攻型':           { zhH:'對攻型', en:'Counter' },
    '载入':             { zhH:'載入', en:'Load' },
    '🎨 色盲配色':      { zhH:'🎨 色盲配色', en:'🎨 Colorblind' },
    '细线':             { zhH:'細線', en:'Thin' },
    '标准':             { zhH:'標準', en:'Normal' },
    '粗线':             { zhH:'粗線', en:'Thick' },
    '🧩 残局习题':      { zhH:'🧩 殘局習題', en:'🧩 Puzzles' },
    '💡 提示':          { zhH:'💡 提示', en:'💡 Hint' },
    '🖼 分享图':        { zhH:'🖼 分享圖', en:'🖼 Share' },
    '📋 棋谱':          { zhH:'📋 棋譜', en:'📋 Moves' },
    '📥 导入':          { zhH:'📥 匯入', en:'📥 Import' },
    '对局记录':         { zhH:'對局記錄', en:'History' },
    '暂无历史对局':     { zhH:'暫無歷史對局', en:'No games yet' },
    '📚 云端棋谱':      { zhH:'📚 雲端棋譜', en:'📚 Cloud games' },
    '⭐ 收藏':          { zhH:'⭐ 收藏', en:'⭐ Favorite' },
    '🧩 题库':          { zhH:'🧩 題庫', en:'🧩 Puzzles' },
    '📢 公告':          { zhH:'📢 公告', en:'📢 News' },
    '💾 备份数据':      { zhH:'💾 備份資料', en:'💾 Backup' },
    '🗑 清除缓存':      { zhH:'🗑 清除快取', en:'🗑 Clear cache' },
    '云端存档':         { zhH:'雲端存檔', en:'Cloud' },
    '未配置':           { zhH:'未配置', en:'Not set' },
    '☁️ 上传战绩':      { zhH:'☁️ 上傳戰績', en:'☁️ Upload' },
    '⬇️ 下载战绩':      { zhH:'⬇️ 下載戰績', en:'⬇️ Download' },
    '登录':             { zhH:'登入', en:'Sign in' },
    '注册':             { zhH:'註冊', en:'Sign up' },
    'GitHub 登录':      { zhH:'GitHub 登入', en:'GitHub' },
    '退出登录':         { zhH:'登出', en:'Sign out' },
    '🏆 排行榜':        { zhH:'🏆 排行榜', en:'🏆 Ranking' },
    '⭐ 收藏局面':      { zhH:'⭐ 收藏局面', en:'⭐ Save position' },
    '📤 导出数据':      { zhH:'📤 匯出資料', en:'📤 Export' },
    '🗑 注销数据':      { zhH:'🗑 註銷資料', en:'🗑 Delete account' },
    '联机对战':         { zhH:'聯機對戰', en:'Online' },
    '未联机':           { zhH:'未聯機', en:'Offline' },
    '🌐 联机大厅':      { zhH:'🌐 聯機大廳', en:'🌐 Lobby' },
    '联机房间':         { zhH:'聯機房間', en:'Room' },
    '🙏 悔棋':          { zhH:'🙏 悔棋', en:'🙏 Undo' },
    '🔄 再来一局':      { zhH:'🔄 再來一局', en:'🔄 Rematch' },
    '🤝 提和':          { zhH:'🤝 提和', en:'🤝 Draw' },
    '🏳 认输':           { zhH:'🏳 認輸', en:'🏳 Resign' },
    '🚪 退出':          { zhH:'🚪 退出', en:'🚪 Leave' },
    '📋 导出棋谱':      { zhH:'📋 匯出棋譜', en:'📋 Export' },
    '同意':             { zhH:'同意', en:'Accept' },
    '拒绝':             { zhH:'拒絕', en:'Decline' },
    '🎲 随机先手':      { zhH:'🎲 隨機先手', en:'🎲 Random' },
    '🔴 我先手':        { zhH:'🔴 我先手', en:'🔴 Red' },
    '⚫ 对方先手':      { zhH:'⚫ 對方先手', en:'⚫ Black' },
    '发送':             { zhH:'傳送', en:'Send' },
    '准备开始':         { zhH:'準備開始', en:'Ready' },
    '棋谱记录将显示在这里…': { zhH:'棋譜記錄將顯示在這裡…', en:'Moves will appear here…' },
    '对局结束':         { zhH:'對局結束', en:'Game over' },
    '📖 复盘':          { zhH:'📖 複盤', en:'📖 Review' },
    '宽松':             { zhH:'寬鬆', en:'Comfortable' },
    '紧凑':             { zhH:'緊湊', en:'Compact' },
    '点选走子':         { zhH:'點選走子', en:'Tap to move' },
    '拖拽走子':         { zhH:'拖拽走子', en:'Drag to move' },
    '🤝 求和':          { zhH:'🤝 求和', en:'🤝 Draw' },
    '⏪ 回退续走':      { zhH:'⏪ 回退續走', en:'⏪ Back to move' },
    '📊 复盘漏招':      { zhH:'📊 複盤漏招', en:'📊 Blunder review' },
    '📄 纯文本谱':      { zhH:'📄 純文字譜', en:'📄 Plain text' },
    '🔗 分享链接':      { zhH:'🔗 分享連結', en:'🔗 Link' },
    '📅 每日一题':      { zhH:'📅 每日一題', en:'📅 Daily' },
    '🔆 保持常亮':      { zhH:'🔆 保持常亮', en:'🔆 Keep awake' },
    '🎯 快速匹配':      { zhH:'🎯 快速配對', en:'🎯 Match' },
    // —— 补全：联机大厅 / 状态行 / 概览等界面文案 ——
    '音效 关':         { zhH:'音效 關', en:'Sound Off' },
    '棋盘 中':         { zhH:'棋盤 中', en:'Board: M' },
    '开始第一局':      { zhH:'開始第一局', en:'Start your first game' },
    '载入习题':        { zhH:'載入習題', en:'Load puzzle' },
    '🔒 未解锁':       { zhH:'🔒 未解鎖', en:'🔒 Locked' },
    '已配置':          { zhH:'已配置', en:'Configured' },
    '未登录：战绩仅存本地；登录后计入积分与排行': { zhH:'未登入：戰績僅存本地；登入後計入積分與排行', en:'Not signed in: stats stay local; sign in to rank and track' },
    '进入房间后可在这里聊天': { zhH:'進入房間後可在這裡聊天', en:'Chat here after joining the room' },
    '你好':            { zhH:'你好', en:'Hi' },
    '好棋！':          { zhH:'好棋！', en:'Nice move!' },
    '和棋？':          { zhH:'和棋？', en:'Draw?' },
    '认输':            { zhH:'認輸', en:'Resign' },
    '再来一局':        { zhH:'再來一局', en:'Rematch' },
    '举报违规消息':    { zhH:'檢舉違規訊息', en:'Report message' },
    '红方 走棋':       { zhH:'紅方 走棋', en:'Red to move' },
    '⚖ 均势':         { zhH:'⚖ 均勢', en:'⚖ Equal' },
    '— 均势':         { zhH:'— 均勢', en:'— Equal' },
    '🔴 我方优势':    { zhH:'🔴 我方優勢', en:'🔴 Our advantage' },
    '🔴 红方优势':    { zhH:'🔴 紅方優勢', en:'🔴 Red advantage' },
    '⚫ 我方优势':    { zhH:'⚫ 我方優勢', en:'⚫ Our advantage' },
    '⚫ 黑方优势':    { zhH:'⚫ 黑方優勢', en:'⚫ Black advantage' },
    '📈 战绩概览':     { zhH:'📈 戰績概覽', en:'📈 Overview' },
    '○ 未连接':        { zhH:'○ 未連線', en:'○ Offline' },
    '昵称':            { zhH:'暱稱', en:'Nickname' },
    '🎲 创建房间':     { zhH:'🎲 建立房間', en:'🎲 Create room' },
    '进入':            { zhH:'進入', en:'Enter' },
    '复制房间码':      { zhH:'複製房間碼', en:'Copy code' },
    '复制邀请链接':    { zhH:'複製邀請連結', en:'Copy invite link' },
    '允许观战：开':    { zhH:'允許觀戰：開', en:'Allow spectators: On' },
    '观战模式：只能看棋，不能落子。': { zhH:'觀戰模式：只能看棋，不能落子。', en:'Spectator mode: watch only, you cannot move.' },
    '进入对局后，悔棋 / 提和 / 认输 / 聊天等操作在右侧房间面板中进行。': { zhH:'進入對局後，悔棋 / 提和 / 認輸 / 聊天等操作在右側房間面板中進行。', en:'Once in a game, undo / draw / resign / chat are in the room panel on the right.' },
    '列表':            { zhH:'列表', en:'List' },
    '↩ 撤回':          { zhH:'↩ 撤回', en:'↩ Undo' },
    '⟳ 新局':          { zhH:'⟳ 新局', en:'⟳ New game' },
    '⏮ 复盘':          { zhH:'⏮ 複盤', en:'⏮ Replay' }
  };
  const PH = {
    '粘贴 FEN 摆局面（可选）': { zhH:'貼上 FEN 擺局面（可選）', en:'Paste FEN (optional)' },
    '聊天…': { zhH:'聊天…', en:'Chat…' },
    '邮箱': { zhH:'信箱', en:'Email' },
    '密码': { zhH:'密碼', en:'Password' }
  };

  /* ---------------- 瞬态文案（toast / 状态 / 日志）多语言注册表 ---------------- */
  const TR = {
    'AI 思考中…': { zhH: 'AI 思考中…', en: 'AI thinking…' },
    'AI 搜索出错': { zhH: 'AI 搜尋出錯', en: 'AI search failed' },
    'AI 无合法走棋 — 你赢了！': { zhH: 'AI 無合法走棋 — 你贏了！', en: 'AI has no legal move — you win!' },
    'GitHub 登录失败：': { zhH: 'GitHub 登入失敗：', en: 'GitHub sign-in failed: ' },
    '↳ AI 参考着法：': { zhH: '↳ AI 參考著法：', en: '↳ AI suggested move: ' },
    '☁️ 已载入云端草稿': { zhH: '☁️ 已載入雲端草稿', en: '☁️ Cloud draft loaded' },
    '♻️ 局面重复一次，继续不变重复可能被判和': { zhH: '♻️ 局面重複一次，繼續不變重複可能被判和', en: '♻️ Position repeated once; another repetition may draw' },
    '♻️ 已为你续上未完成对局（': { zhH: '♻️ 已為你續上未完成對局（', en: '♻️ Resumed your unfinished game (' },
    '⚠️ ${sideName} 被将军！': { zhH: '⚠️ ${sideName} 被將軍！', en: '⚠️ ${sideName} is in check!' },
    '⚠️ FEN 无法解析': { zhH: '⚠️ FEN 無法解析', en: '⚠️ FEN could not be parsed' },
    '⚠️ 三次重复局面，按规则判和': { zhH: '⚠️ 三次重複局面，按規則判和', en: '⚠️ Threefold repetition — draw by rule' },
    '⚠️ 异步异常：': { zhH: '⚠️ 非同步異常：', en: '⚠️ Async error: ' },
    '⚠️ 脚本异常：': { zhH: '⚠️ 腳本異常：', en: '⚠️ Script error: ' },
    '✅ 登录成功': { zhH: '✅ 登入成功', en: '✅ Signed in' },
    '⭐ 已载入收藏局面': { zhH: '⭐ 已載入收藏局面', en: '⭐ Saved position loaded' },
    '举报已记录（前端），请管理员复核': { zhH: '檢舉已記錄（前端），請管理員複核', en: 'Report recorded (client side); admin will review' },
    '再点一次「认输」确认投降': { zhH: '再點一次「認輸」確認投降', en: 'Tap "Resign" again to confirm' },
    '分享对局不存在或已删除': { zhH: '分享對局不存在或已刪除', en: 'Shared game not found or deleted' },
    '可走 ${n} 步': { zhH: '可走 ${n} 步', en: '${n} moves' },
    '可走 ${n} 步 · 可吃 ${e}': { zhH: '可走 ${n} 步 · 可吃 ${e}', en: '${n} moves · ${e} captures' },
    '回退失败：': { zhH: '回退失敗：', en: 'Rollback failed: ' },
    '大厅连接失败，请检查网络后重试': { zhH: '大廳連接失敗，請檢查網路後重試', en: 'Lobby connection failed; check network and retry' },
    '密码至少 6 位': { zhH: '密碼至少 6 位', en: 'Password at least 6 characters' },
    '对局已结束': { zhH: '對局已結束', en: 'Game over' },
    '对局时屏幕保持常亮': { zhH: '對局時螢幕保持常亮', en: 'Keep screen awake during play' },
    '对手拒绝了再战': { zhH: '對手拒絕了再戰', en: 'Opponent declined rematch' },
    '对手拒绝了悔棋': { zhH: '對手拒絕了悔棋', en: 'Opponent declined undo' },
    '对手拒绝了提和': { zhH: '對手拒絕了提和', en: 'Opponent declined draw' },
    '对手离开了，等待新的对手加入': { zhH: '對手離開了，等待新的對手加入', en: 'Opponent left; waiting for a new player' },
    '导出失败：': { zhH: '匯出失敗：', en: 'Export failed: ' },
    '尚未连接': { zhH: '尚未連線', en: 'Not connected yet' },
    '已保存标签': { zhH: '已儲存標籤', en: 'Tags saved' },
    '已发送悔棋申请，等待对方回应…': { zhH: '已傳送悔棋申請，等待對方回應…', en: 'Undo request sent, waiting for reply…' },
    '已发送提和请求，等待对方回应…': { zhH: '已傳送提和請求，等待對方回應…', en: 'Draw request sent, waiting for reply…' },
    '已向对手发送「再来一局」': { zhH: '已向對手發送「再來一局」', en: 'Rematch request sent to opponent' },
    '已回退到第': { zhH: '已回退到第', en: 'Rolled back to move ' },
    '已在本房间': { zhH: '已在本房間', en: 'Already in this room' },
    '已复制房间码': { zhH: '已複製房間碼', en: 'Room code copied' },
    '已复制邀请链接': { zhH: '已複製邀請連結', en: 'Invite link copied' },
    '已生成简版复盘对照': { zhH: '已產生簡版複盤對照', en: 'Simple review comparison generated' },
    '已离开房间': { zhH: '已離開房間', en: 'Left the room' },
    '常亮开启失败：': { zhH: '常亮開啟失敗：', en: 'Failed to keep screen awake: ' },
    '当前局面无合法着法': { zhH: '目前局面無合法著法', en: 'No legal move in this position' },
    '当前浏览器不支持屏幕常亮': { zhH: '目前瀏覽器不支援螢幕常亮', en: 'Screen wake lock not supported by this browser' },
    '悔棋完成': { zhH: '悔棋完成', en: 'Undo done' },
    '房主已解散房间': { zhH: '房主已解散房間', en: 'Host closed the room' },
    '房间已满': { zhH: '房間已滿', en: 'Room full' },
    '房间码是 4 位数字': { zhH: '房間碼是 4 位數字', en: 'Room code is a 4-digit number' },
    '暂无可加入的房间，请稍后再试': { zhH: '暫無可加入的房間，請稍後再試', en: 'No rooms available; try again later' },
    '本局已结束': { zhH: '本局已結束', en: 'This game is over' },
    '本局已结束，请用「再来一局」': { zhH: '本局已結束，請用「再來一局」', en: 'This game ended; use "Rematch"' },
    '注册失败：': { zhH: '註冊失敗：', en: 'Sign-up failed: ' },
    '注销失败：': { zhH: '登出失敗：', en: 'Sign-out failed: ' },
    '申请已发送，等待对方回应…': { zhH: '申請已傳送，等待對方回應…', en: 'Request sent, waiting for reply…' },
    '登录失败：': { zhH: '登入失敗：', en: 'Sign-in failed: ' },
    '联机提和请用房间内「提和」': { zhH: '連線提和請用房間內「提和」', en: 'Use "Offer Draw" in the room for online games' },
    '语音识别不可用': { zhH: '語音辨識不可用', en: 'Speech recognition unavailable' },
    '请先登录再收藏局面': { zhH: '請先登入再收藏局面', en: 'Sign in first to save a position' },
    '请先粘贴 FEN 字符串': { zhH: '請先貼上 FEN 字串', en: 'Paste a FEN string first' },
    '请输入正确的邮箱地址': { zhH: '請輸入正確的信箱地址', en: 'Enter a valid email address' },
    '还没有可回退的着法': { zhH: '還沒有可回退的著法', en: 'No move to roll back to' },
    '邀请链接: ': { zhH: '邀請連結: ', en: 'Invite link: ' },
    '🏁 ${side}${verdict}，${winner} 获胜！': { zhH: '🏁 ${side}${verdict}，${winner} 獲勝！', en: '🏁 ${side}${verdict}, ${winner} wins!' },
    '🏳 一方认输': { zhH: '🏳 一方認輸', en: '🏳 A player resigned' },
    '🏳 对局结束（观战）': { zhH: '🏳 對局結束（觀戰）', en: '🏳 Game over (spectating)' },
    '💡 AI 参考：': { zhH: '💡 AI 參考：', en: '💡 AI tip: ' },
    '💬 解说：': { zhH: '💬 解說：', en: '💬 Commentary: ' },
    '💾 已导出本地数据备份': { zhH: '💾 已匯出本地資料備份', en: '💾 Local data backup exported' },
    '📂 已载入云端对局（只读复盘）': { zhH: '📂 已載入雲端對局（唯讀複盤）', en: '📂 Cloud game loaded (read-only review)' },
    '📂 已载入历史对局（只读复盘）': { zhH: '📂 已載入歷史對局（唯讀複盤）', en: '📂 History game loaded (read-only review)' },
    '📄 纯文本棋谱已导出': { zhH: '📄 純文本棋譜已匯出', en: '📄 Plain-text score exported' },
    '📅 每日一题（连续打卡 ': { zhH: '📅 每日一題（連續打卡 ', en: '📅 Daily puzzle (streak ' },
    '📊 复盘：共 ': { zhH: '📊 複盤：共 ', en: '📊 Review: total ' },
    '📋 棋谱（中文记谱 + 坐标）已复制': { zhH: '📋 棋譜（中文記譜 + 座標）已複製', en: '📋 Score (Chinese notation + coordinates) copied' },
    '📤 个人数据已导出': { zhH: '📤 個人資料已匯出', en: '📤 Personal data exported' },
    '📥 已导入 ': { zhH: '📥 已匯入 ', en: '📥 Imported ' },
    '🔄 新对局开始': { zhH: '🔄 新對局開始', en: '🔄 New game started' },
    '🔗 分享链接已复制': { zhH: '🔗 分享連結已複製', en: '🔗 Share link copied' },
    '🔗 分享链接已复制：': { zhH: '🔗 分享連結已複製：', en: '🔗 Share link copied: ' },
    '🔗 分享链接：': { zhH: '🔗 分享連結：', en: '🔗 Share link: ' },
    '🔗 已通过分享链接载入对局': { zhH: '🔗 已透過分享連結載入對局', en: '🔗 Game loaded via share link' },
    '🖼 分享图已生成': { zhH: '🖼 分享圖已產生', en: '🖼 Share image generated' },
    '🗑 已注销并清除云端数据': { zhH: '🗑 已登出並清除雲端資料', en: '🗑 Signed out and cloud data cleared' },
    '🤝 60 回合无吃子，自然限着判和': { zhH: '🤝 60 回合無吃子，自然限著判和', en: '🤝 60 plies without capture — draw' },
    '🤝 三次重复局面，判和': { zhH: '🤝 三次重複局面，判和', en: '🤝 Threefold repetition — draw' },
    '🤝 双方同意和棋': { zhH: '🤝 雙方同意和棋', en: '🤝 Draw by agreement' },
    '🤝 双方握手言和': { zhH: '🤝 雙方握手言和', en: '🤝 Draw by agreement' },
    '🤝 和棋': { zhH: '🤝 和棋', en: '🤝 Draw' },
    '🤝 对局判和': { zhH: '🤝 對局判和', en: '🤝 Game drawn' },
    '🤝 自然限着判和': { zhH: '🤝 自然限著判和', en: '🤝 Fifty-move draw' },
    // —— 动态状态 / 计数（数字归一化后匹配） ——
    '限着剩余 # 手': { zhH: '限著剩餘 # 手', en: '# moves to limit' },
    '节奏 —': { zhH: '節奏 —', en: 'Pace —' },
    '可选 # 着': { zhH: '可選 # 著', en: '# legal moves' },
    '平均 # ms/手': { zhH: '平均 # ms/著', en: '# ms/move avg' },
    '深度 #': { zhH: '深度 #', en: 'Depth #' },
    '中等 · 深度 4': { zhH: '中等 · 深度 4', en: 'Normal · Depth 4' },
    '子力 +#': { zhH: '子力 +#', en: 'Material +#' },
    '子力差 #': { zhH: '子力差 #', en: 'Material gap #' },
    '在线房间 #': { zhH: '線上房間 #', en: '# online rooms' },
    '观战 # 人': { zhH: '觀戰 # 人', en: '# watching' },
    '胜 # · 负 # · 和 #': { zhH: '勝 # · 負 # · 和 #', en: 'W # · L # · D #' },
    '胜 # · 负 # · 和 # · 连胜 #（最佳 #）': { zhH: '勝 # · 負 # · 和 # · 連勝 #（最佳 #）', en: 'W # · L # · D # · streak # (best #)' },
    '评分 #': { zhH: '評分 #', en: 'Rating #' },
    '胜率 #%': { zhH: '勝率 #%', en: 'Win rate #%' },
    '胜 # · 负 # · 和 # · 胜率 #%': { zhH: '勝 # · 負 # · 和 # · 勝率 #%', en: 'W # · L # · D # · win #%' },
    '当前连胜 # · 最佳连胜 # · 共 # 局': { zhH: '當前連勝 # · 最佳連勝 # · 共 # 局', en: 'Streak # · best # · # games' },
    '已登录玩家': { zhH: '已登入玩家', en: 'Signed in' },
    '玻璃质感': { zhH: '玻璃質感', en: 'Glass' },
    '通透': { zhH: '通透', en: 'Clear' },
    '标准': { zhH: '標準', en: 'Standard' },
    '磨砂': { zhH: '磨砂', en: 'Frosted' },
    '背景纹理': { zhH: '背景紋理', en: 'Background' },
    '纯色': { zhH: '純色', en: 'Plain' },
    '细网格': { zhH: '細網格', en: 'Grid' },
    '柔光斑': { zhH: '柔光斑', en: 'Glow' },
    '落点标记样式': { zhH: '落點標記樣式', en: 'Move marker' },
    '圆点': { zhH: '圓點', en: 'Dot' },
    '圆环': { zhH: '圓環', en: 'Ring' },
    '箭头': { zhH: '箭頭', en: 'Arrow' },
    '网格线颜色': { zhH: '網格線顏色', en: 'Grid line' },
    '跟随主题': { zhH: '跟隨主題', en: 'Theme' },
    '蓝色': { zhH: '藍色', en: 'Blue' },
    '墨褐': { zhH: '墨褐', en: 'Brown' },
    '浅灰': { zhH: '淺灰', en: 'Grey' },
    '深浅色主题': { zhH: '深淺色主題', en: 'Theme mode' },
    '跟随系统': { zhH: '跟隨系統', en: 'System' },
    '浅色': { zhH: '淺色', en: 'Light' },
    '深色': { zhH: '深色', en: 'Dark' },
    '左撇子镜像': { zhH: '左撇子鏡像', en: 'Left-handed mirror' },
    '🪞 镜像开': { zhH: '🪞 鏡像開', en: '🪞 Mirror on' },
    '🪞 左撇子镜像': { zhH: '🪞 左撇子鏡像', en: '🪞 Mirror' },
    '关闭新手提示': { zhH: '關閉新手提示', en: 'Hide tips' },
    '🔗 已复制到剪贴板': { zhH: '🔗 已複製到剪貼簿', en: '🔗 Copied' },
    '🌐 网络已恢复': { zhH: '🌐 網路已恢復', en: '🌐 Back online' },
    '📡 当前离线，数据将先保存在本机': { zhH: '📡 目前離線，資料將先儲存在本機', en: '📡 Offline, saved locally' },
    '📖 棋谱': { zhH: '📖 棋譜', en: '📖 Moves' },
    '展开 / 收起棋谱记录': { zhH: '展開 / 收起棋譜記錄', en: 'Expand / collapse moves' }
  };
  ['zhH', 'en'].forEach(L => {
    Object.keys(TR).forEach(k => { if (TR[k][L] != null) __TR[L][k] = TR[k][L]; });
    Object.keys(DICT).forEach(k => { if (DICT[k][L] != null && __TR[L][k] == null) __TR[L][k] = DICT[k][L]; });
  });

  function translateLeaf(root, lang){
    if(lang==='zh') return;
    root.querySelectorAll('button,option,span,div,a,b,label,td,h1,h2,h3').forEach(n=>{
      if(n.children.length===0 && n.textContent){
        const key=n.textContent.trim();
        const t=(DICT[key] && DICT[key][lang]) || __tr(key);
        if(t && t!==key) n.textContent=t;
      }
      if(n.placeholder){
        const t=PH[n.placeholder] && PH[n.placeholder][lang];
        if(t) n.placeholder=t;
      }
    });
  }
  function applyLang(lang){
    if(lang==='zh'){ location.reload(); return; } // 简中为基线，直接复位
    translateLeaf(document.body, lang);
  }
  let mo=null;
  function bindLang(){
    const sel=document.querySelector('select[title="界面语言（预留）"], select[title*="语言"]');
    if(!sel) return;
    sel.addEventListener('change', ()=>{ LS.set('xq-lang', sel.value); applyLang(sel.value); });
    const cur=LS.get('xq-lang','zh');
    if(cur!=='zh'){ sel.value=cur; applyLang(cur); }
    // 监听后续懒加载 / 轮询注入的节点，补做翻译，避免只在首屏扫一遍
    if(typeof MutationObserver==='function' && !mo){
      mo=new MutationObserver(muts=>{
        if(LS.get('xq-lang','zh')==='zh') return;
        muts.forEach(m=>{
          if(m.addedNodes && m.addedNodes.length){
            for(const n of m.addedNodes){ if(n.nodeType===1) translateLeaf(n, LS.get('xq-lang','zh')); }
          }
          else if(m.type==='characterData' && m.target && m.target.parentElement) translateLeaf(m.target.parentElement, LS.get('xq-lang','zh'));
        });
      });
      mo.observe(document.body, {childList:true, subtree:true, characterData:true});
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', bindLang); else bindLang();

  /* ---------------- 2. 开局名称标注（启发式） ---------------- */
  function openingName(){
    const E=xq(); if(!E||!E.engine) return '';
    const los=E.historyMoves||[]; if(!los.length) return '';
    const eng=E.engine;
    const file=sq=>sq%9;
    let centralCannon=false, blackKnights=0;
    los.forEach((mv,i)=>{
      const from=mv[0], to=mv[1], pc=eng.board[from]||0;
      const pt=pc&7, col=pc>>3;
      if(pt===3 && file(to)===4) centralCannon=true;
      if(pt===5 && col===1) blackKnights++;
    });
    if(centralCannon) return blackKnights>=2 ? '当头炮 · 屏风马应对' : '当头炮';
    if(blackKnights>=2) return '屏风马';
    return '';
  }
  setInterval(()=>{
    const badge=document.getElementById('openingBadge');
    if(!badge) return;
    const n=openingName();
    badge.textContent=n?('开局 · '+n):'';
  },700);

  /* ---------------- 3. 经典开局 / 杀法知识库词条 ---------------- */
  const KB=[
    {t:'当头炮', d:'炮居中路直取中路，是最常见的进攻开局；应法多为屏风马、单提马或列手炮。'},
    {t:'屏风马', d:'双马正起护中卒，弹性稳固，用以抗衡当头炮的主流防御阵型。'},
    {t:'马后炮', d:'马定住将的逃路，炮在马后跟进成杀；注意马脚与炮架同时成立。'},
    {t:'铁门栓', d:'车或炮镇住将门中路，再配合另一车/兵沉下二路完成锁杀。'},
    {t:'海底捞月', d:'车帅占中，沉底车从对方空虚侧翼抽将，是车胜单车的实用残局。'},
    {t:'窝心马', d:'马入九宫中心易受牵制，开局阶段避免轻易跳窝心，注意被炮镇住。'}
  ];
  function buildKnowledge(){
    const list=$('cloudList'); if(!list||list.dataset.kb) return;
    list.dataset.kb='1';
    KB.forEach(k=>{
      const c=document.createElement('div'); c.className='xq-card';
      c.innerHTML='<div class="xq-card-t">📖 '+k.t+'</div><div class="xq-card-d"></div>';
      c.querySelector('.xq-card-d').textContent=k.d;
      list.appendChild(c);
    });
  }
  setInterval(buildKnowledge,1000);

  /* ---------------- 4. 段位体系（本地战绩推导） ---------------- */
  function tier(){
    const E=xq(); if(!E||!E.stats) return {name:'入门', stars:1};
    const s=E.stats, tot=(s.win||0)+(s.lose||0)+(s.draw||0);
    const rate=tot?((s.win||0)/tot):0;
    let name, stars;
    if(tot<5){ name='入门'; stars=1; }
    else if(rate<0.35){ name='初级'; stars=2; }
    else if(rate<0.5){ name='中级'; stars=3; }
    else if(rate<0.65){ name='高级'; stars=4; }
    else if(tot>=30){ name='特级大师'; stars=5; }
    else { name='大师'; stars=5; }
    return {name, stars};
  }
  setInterval(()=>{
    const b=document.getElementById('tierBadge'); if(!b) return;
    const t=tier(); b.textContent=__tr('段位 · ') + __tr(t.name) + ' ' + '★'.repeat(t.stars);
  },900);

  /* ---------------- 5. 棋谱备注 / 标签 / 置顶 / 可见性（本地落库） ---------------- */
  const notesKey='xq_notes_v1';
  function notes(){ try{ return JSON.parse(LS.get(notesKey,'{}')); }catch(e){ return {}; } }
  function saveNotes(n){ LS.set(notesKey, JSON.stringify(n)); }
  function noteKey(rec,i){ return (rec.date||'')+'_'+(rec.mode||'')+'_'+i; }

  function annotateRecent(){
    const box=$('recentList'); if(!box) return;
    const E=xq(); if(!E||!E.stats) return;
    const rec=Array.isArray(E.stats.recent)?E.stats.recent:[];
    const n=notes();
    box.querySelectorAll('[data-recent]').forEach(el=>{
      if(el.dataset.annot) return; el.dataset.annot='1';
      const i=+el.dataset.recent, recG=rec[i]; if(!recG) return;
      const k=noteKey(recG,i);
      const row=document.createElement('div'); row.style.cssText='margin-top:3px;display:flex;gap:6px;flex-wrap:wrap;font-size:11px';
      const pin=document.createElement('button'); pin.className='mini-btn'; pin.textContent=n[k]&&n[k].pin?'📌 已置顶':'📌 置顶';
      const vis=document.createElement('button'); vis.className='mini-btn'; vis.textContent=(n[k]&&n[k].vis==='private')?'🔒 私有':'🌐 公开';
      const tag=document.createElement('button'); tag.className='mini-btn'; tag.textContent='🏷 标签';
      pin.addEventListener('click',ev=>{ ev.stopPropagation(); const all=notes(); all[k]=all[k]||{}; all[k].pin=!all[k].pin; saveNotes(all); pin.textContent=all[k].pin?'📌 已置顶':'📌 置顶'; });
      vis.addEventListener('click',ev=>{ ev.stopPropagation(); const all=notes(); all[k]=all[k]||{}; all[k].vis=all[k].vis==='private'?'public':'private'; saveNotes(all); vis.textContent=all[k].vis==='private'?'🔒 私有':'🌐 公开'; });
      tag.addEventListener('click',ev=>{ ev.stopPropagation(); const all=notes(); all[k]=all[k]||{}; const t=prompt('标签（逗号分隔）', all[k].tags?all[k].tags.join(','):''); if(t!=null){ all[k].tags=t.split(',').map(x=>x.trim()).filter(Boolean); saveNotes(all); toast('已保存标签'); } });
      row.append(pin,vis,tag); el.appendChild(row);
      if(n[k]&&n[k].pin) el.style.order='-1';
    });
  }
  setInterval(annotateRecent,1200);

  /* ---------------- 6. 断线状态提示（前端兜底重连） ---------------- */
  setInterval(()=>{
    const c=$('netConn'); if(!c) return;
    const t=(c.textContent||'');
    c.style.color=/断开|未连接|错误|error/i.test(t)?'#c0392b':'';
  },800);

  /* ---------------- 7. 列表窗口化：日志/历史只渲染可见段 ---------------- */
  // 日志已在引擎内限 200 条；历史列表按 DOM 上限渲染，超出折叠
  setInterval(()=>{
    const box=$('recentList'); if(!box) return;
    const items=box.children;
    if(items.length>30){
      for(let i=30;i<items.length;i++) items[i].style.display='none';
    }
  },1500);

  /* ---------------- 注入徽标容器 ---------------- */
  const statusBox=$('statusBox');
  if(statusBox){
    const wrap=document.createElement('div'); wrap.className='xq-meta-row'; wrap.style.marginTop='4px';
    wrap.innerHTML='<span class="chip" id="openingBadge"></span><span class="chip" id="tierBadge"></span>';
    statusBox.parentNode.insertBefore(wrap, statusBox.nextSibling);
  }
})();
