(function () {
  'use strict';
  const Rules = window.ParcelPuzzle;
  const TrayLayout = window.ParcelTrayLayout;
  const $ = id => document.getElementById(id);
  // 浏览器只提供存储驱动；存档校验与键名由共享模块负责。
  const store = window.ParcelStorage.createStore({
    getItem: key => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value)
  });
  let progress = { lastLevel: 1, completed: [] };
  let initialStorageError = false;
  try {
    progress = store.loadProgress();
  } catch (error) { initialStorageError = true; }
  const requestedLevel = Number(new URL(location.href).searchParams.get('level'));
  let level = Rules.getLevel(requestedLevel) || Rules.getLevel(progress.lastLevel);
  const grid = $('packingGrid');
  const waiting = $('waitingArea');
  const shell = $('gameShell');
  const carton = $('carton');
  const buttons = new Map();
  const fixedButtons = new Map();
  const artworkAngles = new Map();
  let state = Rules.createState(level.id);
  let history = [];
  let selectedId = null;
  let dragging = null;
  let keyboardPlacement = null;
  let phase = 'playing';
  let paused = false;
  let timers = [];
  let lastDialogFocus = null;
  let assist = null;
  let winToken = 0;
  let storageUnavailable = initialStorageError;
  const TRAY_POSE_COUNT = 3;
  let trayPose = 0;
  let pileTimer = null;
  let pileMoving = false;
  let traySlots = new Map();
  let trayUnit = 0;
  let pile3d = null;
  let current3dLayouts = [];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SETTINGS_KEY = 'just-one-more-settings-v1';
  let settings = { muted: false, quality: 'standard' };
  try { const saved = store.readJson(SETTINGS_KEY); if (saved) settings = { muted: saved.muted === true, quality: ['standard', 'smooth', 'flat'].includes(saved.quality) ? saved.quality : 'standard' }; } catch (error) { /* 设置损坏时使用默认值。 */ }
  const audio = window.ParcelAudio.create({ muted: settings.muted });
  const records = window.ParcelRecords.create({ store });
  let completion = null;
  function restore() {
    state = Rules.createState(level.id); history = []; trayPose = 0; phase = 'playing';
    try {
    const saved = store.loadOrder(level.id);
    state = saved.state; history = saved.history; trayPose = saved.trayPose;
    if (Rules.solved(state)) phase = 'finished';
    } catch (error) { storageUnavailable = true; }
  }
  restore();
  records.begin(state);
  function saveProgress() {
    progress = store.saveProgress(progress, level.id, state);
  }
  function save() {
    try {
      store.saveOrder(level.id, { state, history, trayPose });
      saveProgress();
      if (storageUnavailable) { $('gentleNote').textContent = '慢慢来，没有倒计时。'; $('gentleNote').classList.remove('storage-warning'); }
      storageUnavailable = false;
    } catch (error) {
      storageUnavailable = true;
      $('gentleNote').textContent = '浏览器未允许保存；刷新后可能需要重新开始。';
      $('gentleNote').classList.add('storage-warning');
    }
  }
  function say(text, type = '') {
    $('feedback').textContent = text;
    $('feedback').className = 'feedback' + (type ? ' ' + type : '');
  }
  function pieceById(id) { return state.pieces.find(piece => piece.id === id); }
  function boardMetrics() {
    const rect = grid.getBoundingClientRect();
    return { rect, unitX: rect.width / level.cols, unitY: rect.height / level.rows };
  }
  function arrangeTray() {
    const pieces = state.pieces.filter(piece => !piece.inBox);
    const traySize = TrayLayout.measure(waiting.getBoundingClientRect().width);
    waiting.style.height = traySize.height + 'px';
    trayUnit = Math.min(44, (traySize.height - 24) / 4, (traySize.width - 24) / 6);
    if (pile3d) {
      return;
    }
    const shapes = pieces.map(piece => {
      const { w, h } = Rules.size(piece);
      return { id: piece.id, w: Math.max(44, w * trayUnit), h: Math.max(44, h * trayUnit) };
    });
    const slots = TrayLayout.arrange(shapes, traySize.width, traySize.height, { padding: 10, gap: 4, reverse: trayPose % 2 === 1 });
    traySlots = new Map(slots.map(slot => {
      const [w, h] = Rules.SHAPES[Rules.type(pieceById(slot.id))];
      return [slot.id, { ...slot, gripW: Math.max(44, w * trayUnit), gripH: Math.max(44, h * trayUnit), angle: 0, z: 3 + slot.layer }];
    }));
  }
  function fitCartonToViewport() {
    const pixels = value => parseFloat(value) || 0;
    const outerHeight = element => {
      const style = getComputedStyle(element);
      return element.getBoundingClientRect().height + pixels(style.marginTop) + pixels(style.marginBottom);
    };
    const shellStyle = getComputedStyle(shell);
    const bodyStyle = getComputedStyle(document.body);
    const availableWidth = shell.clientWidth - pixels(shellStyle.paddingLeft) - pixels(shellStyle.paddingRight);
    const topHeight = carton.getBoundingClientRect().top - shell.getBoundingClientRect().top;
    const trayBudget = waiting.offsetHeight;
    const belowHeight = outerHeight($('trayHeading').parentElement) + trayBudget + Math.max(36, outerHeight($('feedback'))) + outerHeight($('rotateBtn').parentElement) + outerHeight($('gentleNote')) + pixels(shellStyle.paddingBottom);
    const viewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const pagePadding = pixels(bodyStyle.paddingTop) + pixels(bodyStyle.paddingBottom);
    const inset = pixels(getComputedStyle(grid).left);
    // 每格至少 44px；过矮窗口保留滚动，不继续缩小点击目标。
    const availableHeight = viewportHeight - pagePadding - topHeight - belowHeight;
    const unit = Math.max(44, Math.min((availableWidth - inset * 2) / level.cols, (availableHeight - inset * 2) / level.rows));
    shell.style.setProperty('--carton-size', Math.floor(unit * level.cols + inset * 2) + 'px');
    shell.style.setProperty('--carton-height', Math.floor(unit * level.rows + inset * 2) + 'px');
  }
  function renderArtwork(element, piece, unitX, unitY, padding = 3) {
    const [width, height] = Rules.SHAPES[Rules.type(piece)];
    const previous = artworkAngles.get(piece.id);
    const turn = previous ? (piece.rot - previous.rot + 4) % 4 : 0;
    const delta = !previous ? 0 : turn === 1 ? 90 : turn === 3 ? -90 : turn === 2 ? 180 : 0;
    const angle = previous ? previous.angle + delta : piece.rot * 90;
    artworkAngles.set(piece.id, { rot: piece.rot, angle });
    element.style.setProperty('--art-width', Math.max(1, width * unitX - padding * 2) + 'px');
    element.style.setProperty('--art-height', Math.max(1, height * unitY - padding * 2) + 'px');
    element.style.setProperty('--art-angle', angle + 'deg');
    element.style.setProperty('--art-scatter', !piece.inBox && element.classList.contains('piece') && !pile3d ? traySlots.get(piece.id).angle + 'deg' : '0deg');
  }
  function clearPreview() {
    $('dropPreview').hidden = true;
    for (const button of buttons.values()) button.classList.remove('obstacle');
    for (const button of fixedButtons.values()) button.classList.remove('obstacle');
  }
  function showPreview(piece, x, y) {
    const result = Rules.fits(state, piece.id, x, y);
    const { w, h } = Rules.size(piece);
    const preview = $('dropPreview');
    preview.hidden = false;
    preview.classList.toggle('invalid', !result.valid);
    preview.style.left = (x / level.cols * 100) + '%';
    preview.style.top = (y / level.rows * 100) + '%';
    preview.style.width = (w / level.cols * 100) + '%';
    preview.style.height = (h / level.rows * 100) + '%';
    preview.style.clipPath = Rules.outline(piece);
    for (const [id, button] of buttons) button.classList.toggle('obstacle', result.conflicts.includes(id));
    for (const [id, button] of fixedButtons) button.classList.toggle('obstacle', result.conflicts.includes('fixed:' + id));
    return result;
  }
  function blockedMessage(result, otherwise) {
    const fixed = (level.fixed || []).find(item => result?.conflicts?.includes('fixed:' + item.id));
    return fixed ? fixed.name + '已经固定，这一格不能放物品。试试绕开它。' : otherwise;
  }
  function renderFixed() {
    const active = new Set((level.fixed || []).map(item => item.id));
    for (const [id, button] of fixedButtons) if (!active.has(id)) { button.remove(); fixedButtons.delete(id); }
    for (const item of level.fixed || []) {
      let button = fixedButtons.get(item.id);
      if (!button) {
        button = document.createElement('button'); button.type = 'button'; button.className = 'fixed-piece'; button.dataset.fixedId = item.id;
        const image = document.createElement('img'); image.src = 'assets/' + item.id + '.svg'; image.alt = ''; image.draggable = false;
        button.append(image);
        const explain = () => {
          if (paused || phase !== 'playing' || dragging) return;
          selectedId = null; keyboardPlacement = null; clearPreview(); updateControls();
          say(item.name + '已经固定，不能拿出或旋转；围着它装其余' + state.pieces.length + '件就好。');
        };
        button.addEventListener('click', explain); button.addEventListener('focus', explain);
        button.addEventListener('pointerdown', event => event.stopPropagation());
        fixedButtons.set(item.id, button); grid.append(button);
      }
      const occupied = item.cells || [[0, 0]];
      const w = Math.max(...occupied.map(cell => cell[0])) + 1, h = Math.max(...occupied.map(cell => cell[1])) + 1;
      Object.assign(button.style, { left: item.x / level.cols * 100 + '%', top: item.y / level.rows * 100 + '%', width: w / level.cols * 100 + '%', height: h / level.rows * 100 + '%' });
      button.setAttribute('aria-label', item.name + '，第' + (item.y + 1) + '行第' + (item.x + 1) + '列，已固定，不能移动或旋转');
      button.disabled = phase !== 'playing';
    }
  }
  function updateControls() {
    const piece = pieceById(selectedId);
    const selected = !!piece;
    $('rotateBtn').disabled = phase !== 'playing' || !selected || !!dragging;
    $('rotateBtn').title = selected ? '顺时针旋转' + piece.name + ' 90°（R）' : '先选中一件物品';
    $('takeOutBtn').disabled = phase !== 'playing' || !selected || !piece.inBox || !!dragging;
    $('undoBtn').disabled = !history.length || !!dragging || phase === 'sealing';
    $('resetBtn').disabled = !!dragging || phase === 'sealing';
    $('pauseBtn').disabled = phase === 'sealing';
    $('orderMenuBtn').disabled = phase === 'sealing' || !!dragging;
    $('shakeBtn').disabled = phase !== 'playing' || paused || !!dragging || pileMoving || !state.pieces.some(piece => !piece.inBox);
    for (const [id, button] of buttons) {
      const checked = id === selectedId;
      button.classList.toggle('selected', checked && phase === 'playing');
      button.setAttribute('aria-pressed', String(checked));
      button.disabled = phase !== 'playing';
    }
    pile3d?.select(selectedId);
    assist?.update();
  }
  function render() {
    // 重玩和通关后撤销时，先恢复待装区的布局再测量，避免隐藏区宽度为零导致排布无法结束。
    shell.classList.remove('finished');
    // 导航或窗口切换期间可能收到宽度为零的resize；等可见尺寸恢复再排布。
    if (waiting.getBoundingClientRect().width <= 24) { shell.classList.toggle('finished', phase === 'finished'); return; }
    shell.dataset.level = level.id;
    grid.style.setProperty('--grid-columns', level.cols);
    grid.style.setProperty('--grid-rows', level.rows);
    grid.setAttribute('aria-label', level.rows + '行' + level.cols + '列纸箱，从下方拖入物品');
    document.title = '就差这一件 · 第' + level.id + '单';
    $('orderNumber').textContent = 'ORDER ' + String(level.id).padStart(3, '0');
    $('orderProgress').textContent = String(level.id).padStart(2, '0') + ' / ' + String(Rules.LEVELS.length).padStart(2, '0');
    $('orderTitle').textContent = level.title;
    $('orderSubtitle').textContent = level.subtitle;
    $('customerNote').textContent = level.note;
    document.querySelector('.shipping-route').textContent = 'NO. ' + String(level.id).padStart(3, '0') + ' / 已封箱';
    const reviewHash = level.id === 1 ? 'firstplay' : level.id === 2 ? 'secondplay' : level.id === 3 ? 'thirdplay' : 'gameplay';
    document.querySelectorAll('a[href^="管理后台.html#"]').forEach(link => { link.href = '管理后台.html#' + reviewHash; });
    $('pauseInstructions').textContent = '直接拖起托盘里的物品，全部装好就封箱。每件都可旋转，也能拿出来重新摆。';
    $('pauseDetail').textContent = '本单共 ' + state.pieces.length + ' 件物品。没有倒计时，也没有广告。';
    const activeIds = new Set(state.pieces.map(piece => piece.id));
    for (const [id, button] of buttons) if (!activeIds.has(id)) { button.remove(); buttons.delete(id); artworkAngles.delete(id); }
    arrangeTray();
    fitCartonToViewport();
    shell.classList.toggle('finished', phase === 'finished');
    const { unitX, unitY } = boardMetrics();
    renderFixed();
    state.pieces.forEach(piece => {
      let button = buttons.get(piece.id);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'piece';
        button.dataset.id = piece.id;
        const img = document.createElement('img');
        img.src = 'assets/' + Rules.type(piece) + '.svg';
        img.className = 'piece-art';
        img.alt = '';
        img.draggable = false;
        const grip = document.createElement('span');
        grip.className = 'piece-grip';
        grip.append(img);
        button.append(grip);
        button.addEventListener('pointerdown', onPieceDown);
        button.addEventListener('keydown', onPieceKey);
        button.addEventListener('focus', () => select(piece.id));
        button.addEventListener('click', event => { if (!event.detail && phase === 'playing' && !paused) select(piece.id); });
        buttons.set(piece.id, button);
      }
      const pieceImage = button.querySelector('img');
      if (pile3d && pieceImage.dataset.model !== '3d') { pieceImage.src = pile3d.packingImage(Rules.type(piece)); pieceImage.dataset.model = '3d'; }
      else if (!pile3d && pieceImage.dataset.model === '3d') { pieceImage.src = 'assets/' + Rules.type(piece) + '.svg'; delete pieceImage.dataset.model; }
      const parent = piece.inBox ? grid : waiting;
      if (button.parentElement !== parent) parent.append(button);
      const { w, h } = Rules.size(piece);
      button.dataset.rot = String(piece.rot);
      button.setAttribute('aria-label', piece.name + (piece.inBox ? '，第' + (piece.y + 1) + '行，第' + (piece.x + 1) + '列' : '，待装入') + '，' + w + '格宽' + h + '格高，朝向' + piece.rot * 90 + '度');
      button.tabIndex = 0;
      button.removeAttribute('aria-hidden');
      button.style.clipPath = piece.inBox ? Rules.outline(piece) : '';
      if (piece.inBox) {
        Object.assign(button.style, { left: piece.x / level.cols * 100 + '%', top: piece.y / level.rows * 100 + '%', width: w / level.cols * 100 + '%', height: h / level.rows * 100 + '%' });
        button.style.removeProperty('z-index');
        renderArtwork(button, piece, unitX, unitY);
      } else if (!pile3d) {
        const slot = traySlots.get(piece.id);
        Object.assign(button.style, { left: slot.x + 'px', top: slot.y + 'px', width: slot.w + 'px', height: slot.h + 'px', zIndex: String(slot.z) });
        button.style.setProperty('--grip-width', slot.gripW + 'px');
        button.style.setProperty('--grip-height', slot.gripH + 'px');
        renderArtwork(button, piece, trayUnit, trayUnit);
      } else {
        button.style.removeProperty('z-index');
        renderArtwork(button, piece, trayUnit, trayUnit);
      }
    });
    pile3d?.sync(state.pieces, { selectedId });
    $('moveCount').textContent = state.moves + ' 步';
    const remaining = state.pieces.filter(piece => !piece.inBox).length;
    $('packedNote').hidden = remaining !== 0;
    $('trayHeading').textContent = remaining ? '待装物品' : '全部装好了';
    $('targetState').textContent = '剩余 ' + remaining + ' 件';
    $('emptyBoxHint').hidden = remaining !== state.pieces.length || !!level.fixed?.length;
    $('result').hidden = phase !== 'finished';
    $('nextBtn').hidden = !Rules.getLevel(level.id + 1);
    $('nextBtn').textContent = '接第' + ({ 1: '二', 2: '三' }[level.id] || level.id + 1) + '单';
    $('replayBtn').textContent = '再试一种摆法';
    const nextOrder = Rules.getLevel(level.id + 1);
    $('resultFootnote').textContent = nextOrder ? '下一单 · ' + nextOrder.title + '。' : '十箱都认识了，也可以回去试试更少步数的摆法。';
    if (phase === 'finished') {
      carton.classList.add('closing', 'taping', 'labeling');
      $('resultText').textContent = state.moves + ' 步，' + state.pieces.length + ' 件物品都装好了。';
      const best = records.best(level.id);
      $('resultBest').textContent = best ? (completion?.newBest ? completion.first ? '第一次完成，记下了！ · ' : '刷新个人纪录！ · ' : '') + '个人最好 ' + best.moves + ' 步' : '再装一箱，开始记录个人最好成绩。';
      $('resultBest').classList.toggle('new-best', !!completion?.newBest);
    }
    updateControls();
  }
  function select(id) {
    if (phase !== 'playing' || paused) return;
    if (keyboardPlacement && keyboardPlacement.id !== id) { keyboardPlacement = null; clearPreview(); }
    selectedId = id;
    updateControls();
    const piece = pieceById(id);
    if (!piece) return;
    const { w, h } = Rules.size(piece);
    say(piece.name + ' · ' + w + ' × ' + h + ' 格。' + (w > level.cols || h > level.rows ? '这个方向太长了，点“旋转”试试。' : !piece.inBox ? '拖进纸箱，出现绿色落点后松手。' : '拖动调整位置，也可以先拿出来。'));
  }
  function commit(next, message) {
    if (next === state) return false;
    const before = state;
    history.push(Rules.clone(state));
    if (history.length > 100) history.shift();
    state = next;
    const changedPiece = state.pieces.find(p => { const old = before.pieces.find(item => item.id === p.id); return p.rot !== old.rot || p.inBox !== old.inBox || p.x !== old.x || p.y !== old.y; });
    const previousPiece = before.pieces.find(p => p.id === changedPiece?.id);
    const actionType = changedPiece.rot !== previousPiece.rot ? 'rotate' : !changedPiece.inBox ? 'takeOut' : 'place';
    records.action(state, actionType); audio.play(actionType);
    assist?.changed(before, state);
    keyboardPlacement = null;
    clearPreview();
    save();
    render();
    say(message || '这个位置，刚刚好。', 'good');
    if (Rules.solved(state)) startSealing();
    return true;
  }
  function cancelDrag(silent = false) {
    document.querySelectorAll('.drag-ghost').forEach(ghost => ghost.remove());
    if (!dragging) return;
    const current = dragging;
    dragging = null;
    if (current.ghost) current.ghost.remove();
    current.button.classList.remove('is-dragging');
    pile3d?.release({ cancel: true });
    waiting.classList.remove('grabbing');
    waiting.classList.remove('receiving');
    try { if (current.captureTarget.hasPointerCapture(current.pointerId)) current.captureTarget.releasePointerCapture(current.pointerId); } catch (error) { /* 指针可能已经由系统释放。 */ }
    clearPreview();
    updateControls();
    if (!silent) say('已取消移动，包裹留在原位。');
  }
  function onPieceDown(event) {
    beginPieceDrag(event, event.currentTarget, false);
  }
  function beginPieceDrag(event, button, physical) {
    if (phase !== 'playing' || paused || dragging || event.button > 0) return;
    document.querySelectorAll('.drag-ghost').forEach(ghost => ghost.remove());
    event.preventDefault();
    stopPileMotion();
    selectedId = button.dataset.id;
    keyboardPlacement = null;
    clearPreview();
    // 触摸热区可能比物件占位更大；用实际插画区域计算抓取点，避免从待装区拖入时横向跳格。
    const artRect = physical ? button.getBoundingClientRect() : button.querySelector('.piece-art').getBoundingClientRect();
    const fractions = {
      x: Math.max(0, Math.min(1, (event.clientX - artRect.left) / Math.max(1, artRect.width))),
      y: Math.max(0, Math.min(1, (event.clientY - artRect.top) / Math.max(1, artRect.height)))
    };
    dragging = { pointerId: event.pointerId, id: selectedId, button, startX: event.clientX, startY: event.clientY,
      fractionX: fractions.x, fractionY: fractions.y,
      moved: false, ghost: null, candidate: null, physical: physical === true, captureTarget: physical === true ? waiting : button };
    if (!physical) button.focus({ preventScroll: true });
    if (physical === true) { pile3d.grab(selectedId, event.clientX, event.clientY); waiting.classList.add('grabbing'); }
    try { dragging.captureTarget.setPointerCapture(event.pointerId); } catch (error) { /* 窗口级事件仍然处理拖放。 */ }
    updateControls();
  }
  function moveDrag(event) {
    if (!dragging || event.pointerId !== dragging.pointerId) return;
    const current = dragging;
    if (!current.moved && Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < 5) return;
    if (event.cancelable) event.preventDefault();
    const piece = pieceById(current.id);
    const { w, h } = Rules.size(piece);
    const { rect, unitX, unitY } = boardMetrics();
    const width = w * unitX;
    const height = h * unitY;
    const trayRect = waiting.getBoundingClientRect();
    const overTray = event.clientX >= trayRect.left && event.clientX <= trayRect.right && event.clientY >= trayRect.top && event.clientY <= trayRect.bottom;
    if (!current.moved) {
      current.moved = true;
      current.ghost = document.createElement('div');
      current.ghost.className = 'drag-ghost';
      current.ghost.dataset.rot = String(piece.rot);
      current.ghost.setAttribute('aria-hidden', 'true');
      const img = document.createElement('img');
      img.src = pile3d ? pile3d.packingImage(Rules.type(piece)) : 'assets/' + Rules.type(piece) + '.svg';
      img.alt = '';
      current.ghost.append(img);
      document.body.append(current.ghost);
      current.button.classList.add('is-dragging');
    }
    if (current.physical) {
      pile3d.drag(event.clientX, event.clientY, !overTray);
      current.ghost.hidden = overTray;
      if (overTray) { current.candidate = { rearrange: true, valid: true }; clearPreview(); say('托盘内只整理；拖进箱内，绿色落点出现后松手。'); return; }
    }
    const left = event.clientX - current.fractionX * width;
    const top = event.clientY - current.fractionY * height;
    Object.assign(current.ghost.style, { left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px' });
    renderArtwork(current.ghost, piece, unitX, unitY, 0);
    const x = Math.round((left - rect.left) / unitX);
    const y = Math.round((top - rect.top) / unitY);
    const overlaps = left < rect.right && left + width > rect.left && top < rect.bottom && top + height > rect.top;
    // 只有指针和整个物品都进入纸箱才允许吸附，箱沿附近留出小量对齐容差。
    const tolerance = Math.min(5, unitX * .10, unitY * .10);
    const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    const contained = inside && left >= rect.left - tolerance && top >= rect.top - tolerance && left + width <= rect.right + tolerance && top + height <= rect.bottom + tolerance;
    const fit = Rules.fits(state, piece.id, x, y);
    current.candidate = piece.inBox && overTray ? { takeOut: true, valid: true } : { x, y, ...fit, valid: contained && fit.valid, reason: contained ? fit.reason : 'outside' };
    waiting.classList.toggle('receiving', !!current.candidate.takeOut);
    if (current.candidate.takeOut) { clearPreview(); say('松手，把' + piece.name + '先拿出来。'); return; }
    if (overlaps && x > -w && y > -h && x < level.cols && y < level.rows) {
      showPreview(piece, x, y);
      $('dropPreview').classList.toggle('invalid', !current.candidate.valid);
      if (!current.candidate.valid) say(blockedMessage(current.candidate, current.candidate.reason === 'occupied' ? '这里还有包裹，先给它腾出位置。' : '超出纸箱了，往里挪一点。'), 'warning');
      else say('松手放下' + piece.name + '。', 'good');
    } else { clearPreview(); say('把包裹放进纸箱里。'); }
  }
  function endDrag(event) {
    if (!dragging || event.pointerId !== dragging.pointerId) return;
    // 松手坐标可能与最后一次 pointermove 不同，不能沿用之前的合法落点。
    if (dragging.moved) moveDrag(event);
    const current = dragging;
    const moved = current.moved;
    const candidate = current.candidate;
    dragging = null;
    current.button.classList.remove('is-dragging');
    waiting.classList.remove('grabbing');
    pile3d?.release({ cancel: !candidate?.valid || !moved });
    waiting.classList.remove('receiving');
    try { if (current.captureTarget.hasPointerCapture(current.pointerId)) current.captureTarget.releasePointerCapture(current.pointerId); } catch (error) { /* 自动释放不影响操作结果。 */ }
    clearPreview();
    if (!moved) { select(current.id); updateControls(); return; }
    if (candidate?.rearrange) { current.ghost?.remove(); updateControls(); say('放回托盘了，整理不计步。'); return; }
    const next = candidate && candidate.valid ? candidate.takeOut ? Rules.takeOut(state, current.id) : Rules.place(state, current.id, candidate.x, candidate.y) : state;
    if (candidate && candidate.valid) {
      if (current.ghost) current.ghost.remove();
      if (!commit(next, pieceById(current.id).name + (candidate.takeOut ? '先拿出来了。' : '放好了。'))) { updateControls(); say('还在原来的位置，可以继续调整。'); }
      else if (candidate.takeOut) pile3d?.dropAt(current.id, event.clientX, event.clientY);
    } else {
      current.ghost?.remove();
      audio.play('blocked');
      current.button.classList.remove('snap-back');
      void current.button.offsetWidth;
      current.button.classList.add('snap-back');
      say(blockedMessage(candidate, candidate && candidate.reason === 'occupied' ? '这里放不下。没关系，包裹回到原位了。' : '放在纸箱里面就好，包裹已回到原位。'), 'warning');
      updateControls();
    }
  }
  function rotateSelected() {
    if (phase !== 'playing' || paused || dragging || !selectedId) return;
    const piece = pieceById(selectedId);
    const next = Rules.rotate(state, selectedId);
    if (next === state) {
      audio.play('blocked');
      buttons.get(selectedId).classList.add('snap-back');
      say('转过来会碰到其他包裹，先腾出空间。', 'warning');
      return;
    }
    commit(next, piece.name + '顺时针转了 90°。');
  }
  function undo() {
    if (paused || phase === 'sealing' || !history.length || dragging) return;
    winToken += 1;
    timers.forEach(clearTimeout); timers = [];
    if (phase === 'finished') { records.begin(history.at(-1)); completion = null; }
    state = history.pop();
    records.action(state, 'undo'); audio.play('undo');
    assist?.clearHint();
    phase = 'playing';
    keyboardPlacement = null;
    carton.classList.remove('closing', 'taping', 'labeling');
    save(); clearPreview(); render();
    say('回到上一步了，继续试试。');
  }
  function startSealing() {
    if (phase !== 'playing') return;
    completion = records.finish(state);
    phase = 'sealing';
    selectedId = null;
    updateControls();
    say('刚好装下。把这一箱封好……', 'good');
    const token = ++winToken;
    const later = (delay, fn) => timers.push(setTimeout(() => { if (winToken === token) fn(); }, reducedMotion ? delay / 10 : delay));
    later(160, () => carton.classList.add('closing'));
    later(850, () => { carton.classList.add('taping'); audio.play('seal'); say('拉好胶带……', 'good'); });
    later(1450, () => { carton.classList.add('labeling'); say('贴好运单，准备出发。', 'good'); });
    later(2000, () => {
      phase = 'finished'; save(); render();
      audio.play('complete');
      $('resultTitle').setAttribute('tabindex', '-1');
      $('resultTitle').focus({ preventScroll: true });
    });
  }
  function reset() {
    records.pause('restarted'); completion = null;
    stopPileMotion();
    trayPose = 0;
    winToken += 1;
    timers.forEach(clearTimeout); timers = [];
    cancelDrag(true);
    state = Rules.createState(level.id); history = []; selectedId = null; keyboardPlacement = null; phase = 'playing'; assist?.clearHint();
    records.begin(state);
    pile3d?.reset(state.pieces);
    carton.classList.remove('closing', 'taping', 'labeling');
    clearPreview(); save(); render();
    say(level.intro);
    $('pauseBtn').focus({ preventScroll: true });
  }
  function showOrders() {
    $('orderList').replaceChildren();
    for (const config of Rules.LEVELS) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'order-option';
      button.dataset.level = config.id;
      const number = document.createElement('span'); number.className = 'order-option-number'; number.textContent = String(config.id).padStart(2, '0');
      const title = document.createElement('strong'); title.textContent = config.title;
      const status = document.createElement('span'); status.className = 'order-option-status';
      const best = records.best(config.id);
      status.textContent = best ? '最好 ' + best.moves + ' 步' : config.id === level.id ? '正在装' : progress.completed.includes(config.id) ? '已完成 · 可重玩' : config.pace || '去装这一箱';
      button.setAttribute('aria-current', config.id === level.id ? 'true' : 'false');
      button.append(number, title, status);
      button.addEventListener('click', () => { closeDialogs(); if (config.id !== level.id) switchLevel(config.id); });
      $('orderList').append(button);
    }
    openDialog('levelOverlay');
  }
  function switchLevel(id) {
    const config = Rules.getLevel(id);
    if (!config || paused || dragging || phase === 'sealing') return;
    records.pause('switched'); completion = null;
    save(); stopPileMotion(); cancelDrag(true);
    winToken++; timers.forEach(clearTimeout); timers = [];
    level = config; selectedId = null; keyboardPlacement = null; assist?.clearHint();
    restore(); artworkAngles.clear(); current3dLayouts = [];
    records.begin(state);
    pile3d?.changeOrder(id, state.pieces);
    carton.classList.remove('closing', 'taping', 'labeling');
    clearPreview(); save(); render();
    say(phase === 'finished' ? '这一单已经装好了，也可以再试一种摆法。' : state.moves ? '上次的摆放还在，接着装。' : level.intro);
    const address = new URL(location.href); address.searchParams.set('level', String(id));
    try { window.history.replaceState(null, '', address); } catch (error) { /* 本地文件环境也可用订单入口切换。 */ }
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('orderTitle').setAttribute('tabindex', '-1'); $('orderTitle').focus({ preventScroll: true });
  }
  function openDialog(id) {
    if (phase === 'sealing') return;
    cancelDrag(true); keyboardPlacement = null; clearPreview();
    stopPileMotion();
    lastDialogFocus = document.activeElement;
    paused = true;
    records.pause();
    pile3d?.setPaused(true);
    $(id).hidden = false;
    assist?.update();
    shell.inert = true;
    $(id).querySelector('button').focus();
  }
  function closeDialogs() {
    document.querySelectorAll('.overlay').forEach(element => { element.hidden = true; });
    paused = false; shell.inert = false;
    if (!document.hidden) records.resume();
    pile3d?.setPaused(false);
    updateControls();
    if (lastDialogFocus && lastDialogFocus.isConnected && !lastDialogFocus.disabled) lastDialogFocus.focus({ preventScroll: true });
  }
  function onPieceKey(event) {
    if (phase !== 'playing' || paused) return;
    const id = event.currentTarget.dataset.id;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' '].includes(event.key)) event.preventDefault();
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' '].includes(event.key)) return;
    if (dragging) return;
    if (keyboardPlacement && keyboardPlacement.id !== id) { keyboardPlacement = null; clearPreview(); }
    selectedId = id; updateControls();
    const piece = pieceById(id);
    if (event.key === ' ' || event.key === 'Enter') {
      if (!piece.inBox) {
        if (keyboardPlacement) {
          const result = Rules.fits(state, id, keyboardPlacement.x, keyboardPlacement.y);
          if (result.valid) commit(Rules.place(state, id, keyboardPlacement.x, keyboardPlacement.y), piece.name + '装进去了。');
          else say('这里放不下，用方向键换个位置。', 'warning');
        } else { keyboardPlacement = { id, x: 0, y: 0 }; showPreview(piece, 0, 0); say('方向键调整落点，Enter 放下，Escape 取消。'); }
      } else select(id);
      return;
    }
    const dx = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    const dy = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!piece.inBox) {
      if (!keyboardPlacement) keyboardPlacement = { id, x: 0, y: 0 };
      const { w, h } = Rules.size(piece);
      keyboardPlacement.x = Math.max(0, Math.min(level.cols - w, keyboardPlacement.x + dx));
      keyboardPlacement.y = Math.max(0, Math.min(level.rows - h, keyboardPlacement.y + dy));
      const result = showPreview(piece, keyboardPlacement.x, keyboardPlacement.y);
      say('第' + (keyboardPlacement.y + 1) + '行、第' + (keyboardPlacement.x + 1) + '列。' + (result.valid ? '可以放下，按 Enter 确认。' : '暂时放不下。'), result.valid ? 'good' : 'warning');
    } else {
      const next = Rules.place(state, id, piece.x + dx, piece.y + dy);
      if (!commit(next, piece.name + '挪了一格。')) say('这个方向放不下，换个位置试试。', 'warning');
    }
  }
  // 点选仅选中物品；触摸合成的 click 也不能绕过拖放确认。键盘仍使用 Enter 确认。
  window.addEventListener('pointermove', moveDrag, { passive: false });
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', event => { if (dragging && event.pointerId === dragging.pointerId) cancelDrag(); });
  window.addEventListener('lostpointercapture', event => { if (dragging && event.pointerId === dragging.pointerId) cancelDrag(true); });
  window.addEventListener('blur', () => cancelDrag(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelDrag(true); save(); records.pause(); } else if (!paused) records.resume(); });
  window.addEventListener('resize', () => { stopPileMotion(); cancelDrag(true); keyboardPlacement = null; clearPreview(); render(); });
  window.addEventListener('pagehide', () => { save(); records.pause(); });
  window.addEventListener('pageshow', () => { if (!paused && !document.hidden) records.resume(); });
  document.addEventListener('keydown', event => {
    if (paused) {
      const overlay = [...document.querySelectorAll('.overlay')].find(element => !element.hidden);
      if (event.key === 'Escape') { event.preventDefault(); closeDialogs(); }
      if (event.key === 'Tab') {
        const focusable = [...overlay.querySelectorAll('button,a[href]')].filter(element => !element.disabled && element.getClientRects().length);
        if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1).focus(); }
        else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0].focus(); }
      }
      return;
    }
    if (event.key === 'Escape') { cancelDrag(); keyboardPlacement = null; clearPreview(); selectedId = null; updateControls(); return; }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.toLowerCase() === 'r') { event.preventDefault(); rotateSelected(); }
    if (event.key.toLowerCase() === 'z') { event.preventDefault(); undo(); }
  });
  function bindAction(id, action) {
    const button = $(id);
    let touch = null;
    let handledTouchAt = -Infinity;
    button.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' && event.isPrimary && !button.disabled) touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    button.addEventListener('pointercancel', () => { touch = null; });
    button.addEventListener('pointerup', event => {
      if (!touch || event.pointerId !== touch.id) return;
      const start = touch;
      touch = null;
      if (button.disabled || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) return;
      // 拖放后部分移动浏览器会省略兼容 click，轻触直接执行；随后补发的 click 不重复执行。
      handledTouchAt = performance.now();
      action();
    });
    button.addEventListener('click', event => {
      const fromTouch = event.pointerType === 'touch' || !!event.sourceCapabilities?.firesTouchEvents;
      if (fromTouch && performance.now() - handledTouchAt < 1000) return;
      action();
    });
  }
  function stopPileMotion() {
    clearTimeout(pileTimer);
    pileMoving = false;
    waiting.classList.remove('shaking');
  }
  function shakeTray() {
    if (phase !== 'playing' || paused || dragging || pileMoving || !state.pieces.some(piece => !piece.inBox)) return;
    trayPose = (trayPose + 1) % TRAY_POSE_COUNT;
    assist?.clearHint();
    selectedId = null;
    keyboardPlacement = null;
    clearPreview();
    if (pile3d) {
      pile3d.shake(); pileMoving = true; updateControls();
      say('轻轻晃一晃，物件会自己碰撞、翻滚和落稳。');
      pileTimer = setTimeout(() => { stopPileMotion(); updateControls(); }, reducedMotion ? 240 : 850);
      return;
    }
    pileMoving = !reducedMotion;
    if (pileMoving) waiting.classList.add('shaking');
    render(); save();
    say('翻松一点，看看先拿哪一件。');
    if (pileMoving) pileTimer = setTimeout(() => { stopPileMotion(); updateControls(); }, 560);
  }
  bindAction('shakeBtn', shakeTray);
  bindAction('rotateBtn', rotateSelected);
  bindAction('takeOutBtn', () => {
    if (phase !== 'playing' || paused || dragging || !selectedId) return;
    commit(Rules.takeOut(state, selectedId), pieceById(selectedId).name + '先拿出来了。');
  });
  bindAction('undoBtn', undo);
  bindAction('resetBtn', () => state.moves || history.length ? openDialog('resetOverlay') : reset());
  bindAction('replayBtn', reset);
  bindAction('nextBtn', () => switchLevel(level.id + 1));
  bindAction('orderMenuBtn', showOrders);
  bindAction('chooseOrderBtn', () => { closeDialogs(); showOrders(); });
  bindAction('closeOrdersBtn', closeDialogs);
  bindAction('pauseBtn', () => openDialog('pauseOverlay'));
  bindAction('resumeBtn', closeDialogs);
  bindAction('cancelReset', closeDialogs);
  bindAction('confirmReset', () => { closeDialogs(); reset(); });
  bindAction('hintBtn', () => { closeDialogs(); assist?.requestHint(); });
  bindAction('quickHintBtn', () => assist?.requestHint());
  function physicalLayouts(layouts) {
    current3dLayouts = layouts;
    for (const layout of layouts) {
      const button = buttons.get(layout.id); if (!button || pieceById(layout.id)?.inBox) continue;
      Object.assign(button.style, { left: layout.x + 'px', top: layout.y + 'px', width: Math.max(44, layout.w) + 'px', height: Math.max(44, layout.h) + 'px' });
    }
  }
  let physicalEventsBound = false;
  function createPhysicalTray() {
    if (settings.quality === 'flat') return;
    try {
      pile3d = window.ParcelPile3D?.create({ container: waiting, reducedMotion, quality: settings.quality, storageId: level.id, storageRevision: level.revision, onFrame: physicalLayouts, onError: fallbackTray }) || null;
    } catch (error) { pile3d = null; }
    if (!pile3d) { waiting.classList.remove('pile-3d'); waiting.querySelector('.pile-canvas')?.remove(); return; }
    if (physicalEventsBound) return;
    physicalEventsBound = true;
    waiting.addEventListener('pointerdown', event => {
      if (!pile3d || !event.target.classList.contains('pile-canvas') || paused || dragging || phase !== 'playing') return;
      const hit = pile3d.pick(event.clientX, event.clientY);
      if (hit && buttons.has(hit.id)) beginPieceDrag(event, buttons.get(hit.id), true);
    });
    window.addEventListener('resize', () => pile3d?.resize());
  }
  function fallbackTray() {
    cancelDrag(true); pile3d?.dispose(); pile3d = null;
    waiting.classList.remove('pile-3d'); waiting.querySelector('.pile-canvas')?.remove();
    render(); say('当前设备已切回平面模式，可以继续装箱。');
  }
  function syncSettings() {
    $('soundToggle').setAttribute('aria-pressed', String(!settings.muted));
    $('soundToggle').textContent = settings.muted ? '已静音' : '已开启';
    document.querySelectorAll('[data-quality]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.quality === settings.quality)));
    $('qualityNote').textContent = settings.quality === 'flat' ? '平面模式保留全部关卡和操作，随时可以切回。' : settings.quality === 'smooth' ? '流畅模式减少阴影与画面像素，物品大小和操作不变。' : '标准模式保留柔和阴影。手机感觉卡时，可以试试流畅或平面。';
  }
  function saveSettings() {
    try { store.writeJson(SETTINGS_KEY, settings); $('settingsStatus').textContent = '设置已保存。'; }
    catch (error) { $('settingsStatus').textContent = '本次设置已生效，浏览器暂时不能保存。'; }
    syncSettings();
  }
  function setQuality(value) {
    if (!paused || !['standard', 'smooth', 'flat'].includes(value) || phase === 'sealing') return;
    cancelDrag(true); stopPileMotion(); assist?.clearHint(); settings.quality = value; current3dLayouts = [];
    if (value === 'flat') { pile3d?.dispose(); pile3d = null; waiting.classList.remove('pile-3d'); }
    else if (pile3d) pile3d.setQuality(value);
    else createPhysicalTray();
    render(); pile3d?.setPaused(true);
    saveSettings();
    if (value !== 'flat' && !pile3d) $('settingsStatus').textContent = '当前设备暂时使用平面模式，所有关卡仍可继续。';
  }
  function showRecords() {
    $('clearRecordsConfirm').hidden = true;
    const data = records.snapshot(), completed = data.attempts.filter(a => a.status === 'completed').length;
    $('recordsSummary').textContent = '已记录 ' + data.attempts.length + ' 次试玩 · 完成 ' + completed + ' 次';
    $('recordsStatus').textContent = data.storageOk ? '' : '当前浏览器不能保存，记录暂留在本次页面中，请及时导出。';
    $('recordsList').replaceChildren();
    for (const config of Rules.LEVELS) {
      const best = records.best(config.id);
      const row = document.createElement('div'), title = document.createElement('span'), value = document.createElement('strong');
      title.textContent = String(config.id).padStart(2, '0') + ' · ' + config.title; value.textContent = best ? best.moves + ' 步' : '待完成';
      row.append(title, value); $('recordsList').append(row);
    }
  }
  bindAction('settingsBtn', () => { closeDialogs(); syncSettings(); $('settingsStatus').textContent = ''; openDialog('settingsOverlay'); });
  bindAction('closeSettingsBtn', closeDialogs);
  bindAction('soundToggle', () => { settings.muted = !settings.muted; audio.setMuted(settings.muted); saveSettings(); if (!settings.muted) audio.play('place'); });
  document.querySelectorAll('[data-quality]').forEach(button => button.addEventListener('click', () => setQuality(button.dataset.quality)));
  bindAction('recordsBtn', () => { closeDialogs(); openDialog('recordsOverlay'); showRecords(); });
  bindAction('closeRecordsBtn', closeDialogs);
  bindAction('exportRecordsBtn', () => {
    const csv = records.csv(), blob = new Blob([csv], { type: 'text/csv;charset=utf-8' }), url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = '就差这一件-试玩记录-' + new Date().toISOString().slice(0, 10) + '.csv'; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    $('recordsStatus').textContent = '已生成导出文件，请在浏览器下载中查看。';
  });
  bindAction('clearRecordsBtn', () => { $('clearRecordsConfirm').hidden = false; $('confirmClearRecords').focus(); });
  bindAction('cancelClearRecords', () => { $('clearRecordsConfirm').hidden = true; $('clearRecordsBtn').focus(); });
  bindAction('confirmClearRecords', () => { records.clear(state); completion = null; showRecords(); render(); $('recordsStatus').textContent = '记录与个人最好成绩已清除，当前这一单继续单独记录。'; $('clearRecordsBtn').focus(); });
  const resultBest = document.createElement('p'); resultBest.id = 'resultBest'; resultBest.className = 'result-best'; resultBest.setAttribute('role', 'status'); $('resultText').after(resultBest);
  createPhysicalTray();
  const readExperience = () => ({ mode: pile3d ? '3d' : '2d', levelId: level.id, cols: level.cols, rows: level.rows, fixed: Rules.clone(level.fixed || []), state: Rules.clone(state), historyLength: history.length, completed: [...progress.completed], phase, paused, selectedId, dragging: dragging?.id || null, settings: { ...settings }, audio: audio.inspect(), best: records.best(level.id), ...pile3d?.diagnostics(), layouts: current3dLayouts.map(l => ({ ...l })), assist: assist?.diagnostics() });
  Object.defineProperty(window, 'ParcelExperience', { configurable: true, value: Object.freeze({ inspect: readExperience, hitTest: (x, y) => pile3d?.pick(x, y)?.id || null }) });
  let assistLayoutFrame = 0;
  assist = window.ParcelAssist.create({ read: readExperience, buttons, grid, waiting, store, say, onHint: () => records.action(state, 'hint'), onLayout: () => {
    cancelAnimationFrame(assistLayoutFrame);
    assistLayoutFrame = requestAnimationFrame(() => { assistLayoutFrame = 0; if (!dragging) render(); });
  } });
  render();
  if (Rules.solved(state)) save();
  if (phase === 'finished') say('这一箱已经装好了。');
  else if (state.moves) say('上次的摆放保留好了，接着装。');
  else say(level.intro);
  if (storageUnavailable) { $('gentleNote').textContent = '浏览器未允许保存；刷新后可能需要重新开始。'; $('gentleNote').classList.add('storage-warning'); }
}());
