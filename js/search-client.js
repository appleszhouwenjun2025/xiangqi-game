/*
 * AI 搜索主线程编排层：把深度搜索下沉到独立 Web Worker（search-worker.js），
 * 主线程只负责投递局面、接收结果、超时/异常时回退主线程内联搜索。
 * 不再读取内联 <script id="engineSrc">，也不再用 Blob 拼 Worker 脚本。
 */
(function () {
  let __worker = null, __bad = false, __seq = 0, __pending = {};

  function __ensure() {
    if (__worker || __bad) return;
    try {
      __worker = new Worker('js/search-worker.js');
      __worker.onmessage = function (ev) {
        var p = __pending[ev.data.id];
        if (p) {
          delete __pending[ev.data.id];
          ev.data.error ? p.reject(new Error(ev.data.error)) : p.resolve(ev.data);
        }
      };
      __worker.onerror = function () { __bad = true; };
    } catch (e) { __bad = true; }
  }

  window.__xqSearch = function (depth, timeMs, eng) {
    if (__bad || !eng) return Promise.resolve(eng ? eng.searchPosition(depth, timeMs) : 0);
    __ensure();
    if (!__worker) return Promise.resolve(eng.searchPosition(depth, timeMs));
    return new Promise(function (resolve, reject) {
      var id = ++__seq;
      var timer = setTimeout(function () {
        delete __pending[id];
        reject(new Error('worker-timeout'));
      }, Math.max(5000, (timeMs || 3000) + 2500));
      __pending[id] = {
        resolve: function (r) { clearTimeout(timer); resolve(r.best); },
        reject: function (e) { clearTimeout(timer); reject(e); }
      };
      try {
        __worker.postMessage({
          id: id, board: eng.board.slice(), side: eng.sideToMove,
          ply: eng.gamePly || 0, depth: depth, timeMs: timeMs || 0
        });
      } catch (e) {
        delete __pending[id]; clearTimeout(timer); reject(e);
      }
    }).catch(function () { return eng.searchPosition(depth, timeMs); });
  };
})();
