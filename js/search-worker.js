/*
 * AI 搜索后台 Worker（独立线程，不阻塞主线程）。
 * 加载同目录的纯引擎模块 engine.js，按主线程投递的局面做深度搜索，
 * 回传最佳着法；异常以 error 字段回传，由主线程决定是否回退主线程搜索。
 */
importScripts('engine.js');

self.onmessage = function (e) {
  var d = e.data;
  try {
    var eng = new XiangqiEngine();
    eng.board = d.board.slice();
    eng.sideToMove = d.side;
    eng.pieceCount = new Array(16).fill(0);
    for (var i = 0; i < 90; i++) eng.pieceCount[eng.board[i]]++;
    eng.kingSq = [eng.findKing(0), eng.findKing(1)];
    eng.gamePly = d.ply || 0;
    var best = eng.searchPosition(d.depth, d.timeMs);
    self.postMessage({ id: d.id, best: best, nodes: eng.nodes || 0 });
  } catch (err) {
    self.postMessage({ id: d.id, error: String(err && err.message || err) });
  }
};
