/*
 * 真虚拟滚动列表：只渲染可视区（外加缓冲）内的行，长列表不再一次性铺全量 DOM。
 * 与原分批渲染同签名：VList.mount(box, rows, renderRow, bindRow)。
 * - box 为带 overflow-y:auto 的滚动容器；
 * - renderRow(row, idx) 返回行元素；bindRow(el, row, idx) 绑定事件；
 * - 行高按首行实测，测不到时回退默认值；容器尺寸变化会自动重算。
 * - 仅管理带 data-vrow 的行节点，外部追加的备注 / CTA 等兄弟节点保留。
 */
(function () {
  var DEFAULT_ROW_H = 30, BUFFER = 6;

  function measureRow(box, rows, renderRow) {
    var probe = renderRow(rows[0], 0);
    box.appendChild(probe);
    var h = probe.offsetHeight || DEFAULT_ROW_H;
    box.removeChild(probe);
    return Math.max(DEFAULT_ROW_H, h);
  }

  function mount(box, rows, renderRow, bindRow) {
    if (!box) return;
    if (box._v) box._v.destroy();

    var state = { rows: rows || [], renderRow: renderRow, bindRow: bindRow, rowH: DEFAULT_ROW_H, destroy: destroy };
    box._v = state;

    function clearRows() {
      var old = box.querySelectorAll('[data-vrow]');
      for (var i = 0; i < old.length; i++) old[i].remove();
    }

    function renderSlice() {
      var n = state.rows.length;
      var viewH = box.clientHeight || box.offsetHeight || DEFAULT_ROW_H * 6;
      var visible = Math.ceil(viewH / state.rowH) + BUFFER;
      var scrollTop = box.scrollTop || 0;
      var start = Math.max(0, Math.floor(scrollTop / state.rowH) - BUFFER);
      var end = Math.min(n, start + visible);

      clearRows();
      // 外部追加的兄弟节点保持原位，行节点插到其前
      var anchor = box.firstChild;
      for (var i = start; i < end; i++) {
        var el = state.renderRow(state.rows[i], i);
        el.setAttribute('data-vrow', '1');
        if (anchor) box.insertBefore(el, anchor); else box.appendChild(el);
        if (state.bindRow) state.bindRow(el, state.rows[i], i);
      }
      box.style.paddingTop = (start * state.rowH) + 'px';
      box.style.paddingBottom = ((n - end) * state.rowH) + 'px';
    }

    function onScroll() { renderSlice(); }

    function build() {
      state.rowH = measureRow(box, state.rows, state.renderRow);
      renderSlice();
    }

    function destroy() {
      box.removeEventListener('scroll', onScroll);
      if (state._ro) state._ro.disconnect();
      box._v = null;
    }

    build();
    box.addEventListener('scroll', onScroll);

    if (typeof ResizeObserver !== 'undefined') {
      state._ro = new ResizeObserver(function () { renderSlice(); });
      state._ro.observe(box);
    }
  }

  window.VList = { mount: mount };
})();
