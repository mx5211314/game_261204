(function () {
  'use strict';
  const Hints = window.ParcelHints, Rules = window.ParcelPuzzle;
  window.ParcelAssist = { create({ read, buttons, grid, waiting, store, say, onLayout, onHint }) {
    const $ = id => document.getElementById(id);
    const key = 'just-one-more-tutorial-v1';
    let tutorial = { placed: false, rotated: false, skipped: false };
    try { const saved = store.readJson(key); if (saved) for (const name of Object.keys(tutorial)) tutorial[name] = saved[name] === true; } catch (error) { /* 引导存储失败不影响装箱。 */ }
    const initial = read();
    if (initial.state.moves || initial.completed.length) tutorial.placed = true;
    if (initial.state.pieces.some(p => p.rot) || initial.completed.some(id => id > 1)) tutorial.rotated = true;
    let tutorialStage = null, suggestion = null, hintStage = 0, hintKey = '', requestId = 0, busy = false;
    let worker = null, frame = 0, pathKey = '', layoutKey = '';
    const persist = () => { try { store.writeJson(key, tutorial); } catch (error) { /* 不覆盖关卡存档或保存错误提示。 */ } };
    function schedulePosition() { if (!frame) frame = requestAnimationFrame(position); }
    function clearMarks() {
      for (const button of buttons.values()) button.classList.remove('hint-piece');
      $('rotateBtn').classList.remove('assist-target'); $('takeOutBtn').classList.remove('assist-target');
      $('hintPlacement').hidden = true; $('assistRing').hidden = true; $('tutorialGesture').hidden = true;
    }
    function clearHint() {
      requestId++; busy = false; suggestion = null; hintStage = 0; hintKey = '';
      if (worker) { worker.terminate(); worker = null; }
      clearMarks();
    }
    function describe() {
      const { state } = read(), piece = state.pieces.find(p => p.id === suggestion?.id);
      if (!piece) return ['再想一想', '试着给较大的物品留一块连续空间。'];
      if (suggestion.kind === 'takeOut') return ['先腾出一点空间', hintStage === 1 ? '现有摆法需要调整。先拿出一件，再继续装。' : '先把' + piece.name + '拿回托盘，再点提示看看下一步。'];
      if (suggestion.kind === 'rotate') return ['换个方向试试', hintStage === 1 ? '剩余物品需要转向，才能继续留出完整的空间。' : '选中' + piece.name + '，顺时针转' + (suggestion.turns === 1 ? '一下' : suggestion.turns + '次') + (hintStage < 3 ? '。再看一下落点。' : '，放到第' + (suggestion.y + 1) + '行、第' + (suggestion.x + 1) + '列条纹处。')];
      const shape = Rules.size({ ...piece, rot: suggestion.rot });
      return ['下一件可以这样装', hintStage === 1 ? '先留出' + shape.w + ' × ' + shape.h + '格连续空间，其他物品也能接着放下。' : hintStage === 2 ? '试试' + piece.name + '。再点一次提示，可以看具体位置。' : '把' + piece.name + '放到第' + (suggestion.y + 1) + '行、第' + (suggestion.x + 1) + '列的条纹处。'];
    }
    function update() {
      const info = read(), { state } = info;
      const selected = state.pieces.find(p => p.id === info.selectedId);
      // 抓取过程中固定说明卡尺寸，避免手指一按下就因新增引导把箱子推走。
      if (info.dragging) { clearMarks(); $('quickHintBtn').disabled = true; $('hintBtn').disabled = true; return; }
      tutorialStage = !tutorial.skipped && info.phase === 'playing' ? !tutorial.placed ? 'place' : !tutorial.rotated && selected && !selected.inBox && Rules.cells(selected).length > 1 && Rules.size(selected).w !== Rules.size(selected).h ? 'rotate' : null : null;
      clearMarks();
      const visible = !info.paused && info.phase === 'playing' && (busy || suggestion || tutorialStage);
      $('assistPanel').hidden = !visible;
      document.querySelector('.customer-note').hidden = !!visible;
      $('gameShell').classList.toggle('assisting', !!visible);
      $('assistSkip').hidden = !tutorialStage || !!suggestion || busy;
      $('assistMore').hidden = !suggestion || busy;
      $('assistDismiss').hidden = !suggestion || busy;
      $('assistMore').textContent = hintStage === 1 ? '看看是哪件' : hintStage === 2 ? '显示落点' : '已显示建议';
      if (suggestion?.kind === 'takeOut' && hintStage >= 2) $('assistMore').textContent = '已标出物品';
      $('quickHintBtn').disabled = info.phase !== 'playing' || !!info.dragging || busy;
      $('hintBtn').disabled = info.phase !== 'playing' || busy;
      $('quickHintBtn').setAttribute('aria-busy', String(busy));
      if (visible) {
        let title, text;
        if (busy) { title = '想一想这箱怎么装'; text = '正在检查当前摆法，稍等一下。'; }
        else if (suggestion) [title, text] = describe();
        else if (tutorialStage === 'place') { title = '先装进第一件'; text = '按住下方物品拖进纸箱，出现绿色落点后松手。'; }
        else { title = '换个方向也能放'; text = '已经选中' + selected.name + '，点一下“旋转”，再试着摆一摆。'; }
        $('assistTitle').textContent = title; $('assistText').textContent = text;
      }
      $('assistMore').disabled = hintStage >= 3 || (suggestion?.kind === 'takeOut' && hintStage >= 2);
      const nextLayout = [!!visible, $('assistTitle').textContent, $('assistText').textContent, hintStage].join('/');
      if (nextLayout !== layoutKey) { layoutKey = nextLayout; onLayout?.(); }
      if (suggestion && hintStage >= 2 && visible && !info.dragging) {
        buttons.get(suggestion.id)?.classList.add('hint-piece');
        if (suggestion.kind === 'takeOut') $('takeOutBtn').classList.add('assist-target');
        if (suggestion.kind === 'rotate') $('rotateBtn').classList.add('assist-target');
        if (hintStage >= 3 && suggestion.kind !== 'takeOut') {
          const piece = { ...state.pieces.find(p => p.id === suggestion.id), rot: suggestion.rot };
          const { w, h } = Rules.size(piece), config = Rules.board(state), mark = $('hintPlacement');
          Object.assign(mark.style, { left: suggestion.x / config.cols * 100 + '%', top: suggestion.y / config.rows * 100 + '%', width: w / config.cols * 100 + '%', height: h / config.rows * 100 + '%', clipPath: Rules.outline(piece) });
          mark.hidden = false;
        }
      }
      if (visible && tutorialStage === 'rotate' && !suggestion && !info.dragging) $('rotateBtn').classList.add('assist-target');
      if (visible) schedulePosition();
    }
    function position() {
      frame = 0;
      const info = read();
      if ($('assistPanel').hidden || info.paused || info.dragging || document.hidden) return;
      let target;
      if (suggestion && hintStage >= 2) target = buttons.get(suggestion.id);
      const rect = target?.getBoundingClientRect();
      if (rect) {
        const ring = $('assistRing'); ring.hidden = false;
        Object.assign(ring.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
      }
      if (tutorialStage === 'place' && !suggestion && !busy && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const source = waiting.getBoundingClientRect(), dest = grid.getBoundingClientRect();
        if (source.top > 0 && source.bottom <= innerHeight && dest.top > 0) {
          const gesture = $('tutorialGesture'), fromX = source.left + source.width * .48, fromY = source.top + source.height * .55;
          const nextKey = [fromX, fromY, dest.left, dest.top, dest.width].join(':');
          if (nextKey !== pathKey) {
            pathKey = nextKey; gesture.style.left = fromX + 'px'; gesture.style.top = fromY + 'px';
            gesture.style.setProperty('--travel-x', dest.left + dest.width * .5 - fromX + 'px');
            gesture.style.setProperty('--travel-y', dest.top + dest.height * .6 - fromY + 'px');
          }
          gesture.hidden = false;
        } else $('tutorialGesture').hidden = true;
      }
      if (suggestion && hintStage >= 2 && info.mode === '3d' && !info.sleeping) schedulePosition();
    }
    function changed(before, after) {
      const old = new Map(before.pieces.map(p => [p.id, p]));
      if (after.pieces.some(p => p.inBox && !old.get(p.id)?.inBox)) tutorial.placed = true;
      if (after.pieces.some(p => p.rot !== old.get(p.id)?.rot)) tutorial.rotated = true;
      persist(); clearHint(); update();
    }
    function accept(id, next, stateKey) {
      if (id !== requestId || Hints.fingerprint(read().state) !== stateKey) return;
      busy = false;
      if (!next || !['place', 'rotate', 'takeOut'].includes(next.kind)) {
        say(next?.kind === 'complete' ? '这一箱已经装好了。' : '这次没能算出建议，可以先撤销一步，或者拿出一件重新试试。');
        suggestion = null; update(); return;
      }
      suggestion = next; hintStage = 1; hintKey = stateKey; update();
    }
    function requestHint() {
      const info = read();
      if (info.phase !== 'playing' || info.paused || info.dragging || busy) return;
      const stateKey = Hints.fingerprint(info.state);
      if (suggestion && stateKey === hintKey) { hintStage = Math.min(3, hintStage + 1); update(); return; }
      onHint?.();
      clearHint(); busy = true; const id = ++requestId; update();
      // HTTP 环境放进工作线程，直接打开文件时仍能使用有时间上限的本地计算。
      const fallback = () => { if (worker) { worker.terminate(); worker = null; } setTimeout(() => { if (id === requestId) accept(id, Hints.suggest(info.state), stateKey); }, 0); };
      if (location.protocol !== 'file:' && typeof Worker === 'function') {
        try {
          worker = new Worker('hint-worker.js');
          worker.onmessage = event => { const result = event.data; worker?.terminate(); worker = null; accept(result.requestId, result.suggestion, stateKey); };
          worker.onerror = event => { event.preventDefault(); fallback(); };
          worker.postMessage({ requestId: id, state: info.state });
        } catch (error) { fallback(); }
      } else fallback();
    }
    $('assistSkip').addEventListener('click', () => { tutorial.skipped = true; persist(); update(); });
    $('assistDismiss').addEventListener('click', () => { clearHint(); update(); });
    $('assistMore').addEventListener('click', requestHint);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
    window.addEventListener('scroll', schedulePosition, { passive: true, capture: true });
    window.addEventListener('resize', schedulePosition, { passive: true });
    return Object.freeze({ update, changed, clearHint, requestHint, diagnostics: () => ({ tutorial: { ...tutorial }, tutorialStage, hintStage, busy, suggestion: suggestion ? { ...suggestion } : null }) });
  } };
}());
