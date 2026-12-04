(function () {
  'use strict';
  const Rules = window.ParcelPuzzle;
  const $ = id => document.getElementById(id);
  const PROGRESS_KEY = 'just-one-more-orders-v1';
  const saveKey = id => id === 1 ? 'just-one-more-first-order-v2-empty-box' : 'just-one-more-order-' + id + '-v1';
  let progress = { lastLevel: 1, completed: [] };
  let initialStorageError = false;
  try {
    const stored = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null');
    if (stored && Array.isArray(stored.completed)) progress = { lastLevel: Rules.getLevel(stored.lastLevel)?.id || 1, completed: [...new Set(stored.completed.filter(id => !!Rules.getLevel(id)))] };
  } catch (error) { initialStorageError = true; }
  const requestedLevel = Number(new URL(location.href).searchParams.get('level'));
  let level = Rules.getLevel(requestedLevel) || Rules.getLevel(progress.lastLevel);
  let KEY = saveKey(level.id);
  const grid = $('packingGrid');
  const waiting = $('waitingArea');
  const shell = $('gameShell');
  const carton = $('carton');
  const buttons = new Map();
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
  let hintIndex = 0;
  let winToken = 0;
  let storageUnavailable = initialStorageError;
  const TRAY_GAP = 14;
  const TRAY_POSES = [
    { cake: { x: .27, y: .59, angle: -21, z: 4 }, gift: { x: .73, y: .59, angle: 17, z: 3 }, shoes: { x: .50, y: .96, angle: -13, z: 6 }, umbrella: { x: .51, y: .11, angle: -7, z: 5 } },
    { cake: { x: .73, y: .59, angle: 19, z: 3 }, gift: { x: .27, y: .59, angle: -20, z: 4 }, shoes: { x: .49, y: .96, angle: 12, z: 6 }, umbrella: { x: .50, y: .11, angle: 7, z: 5 } },
    { cake: { x: .27, y: .59, angle: -16, z: 4 }, gift: { x: .73, y: .59, angle: 23, z: 3 }, shoes: { x: .49, y: .96, angle: -18, z: 6 }, umbrella: { x: .50, y: .11, angle: -6, z: 5 } }
  ];
  let trayPose = 0;
  let pileTimer = null;
  let pileMoving = false;
  let traySlots = new Map();
  let trayUnit = 0;
  let pile3d = null;
  const inventoryButtons = new Map();
  let current3dLayouts = [];
  const inventory = document.createElement('div');
  inventory.className = 'piece-inventory';
  inventory.setAttribute('role', 'group');
  inventory.setAttribute('aria-label', '物品快捷选择，被挡住时也能选中');
  waiting.append(inventory);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function restore() {
    state = Rules.createState(level.id); history = []; trayPose = 0; phase = 'playing';
    try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && saved.version === 1 && Rules.validState(saved.state) && Rules.levelId(saved.state) === level.id) {
      state = { ...saved.state, levelId: level.id };
      history = Array.isArray(saved.history) ? saved.history.filter(item => Rules.validState(item) && Rules.levelId(item) === level.id).slice(-100).map(item => ({ ...item, levelId: level.id })) : [];
      if (Number.isInteger(saved.trayPose) && saved.trayPose >= 0 && saved.trayPose < TRAY_POSES.length) trayPose = saved.trayPose;
      if (Rules.solved(state)) phase = 'finished';
    }
    } catch (error) { storageUnavailable = true; }
  }
  restore();
  function saveProgress() {
    progress.lastLevel = level.id;
    if (Rules.solved(state) && !progress.completed.includes(level.id)) progress.completed.push(level.id);
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: 1, state, history, trayPose }));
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
    if (pile3d) {
      trayUnit = Math.max(1, Math.min(48, waiting.clientWidth / 7));
      const compact = level.id === 2 && innerHeight <= 760 && innerWidth <= 700;
      waiting.style.height = Math.round(Math.max(175, waiting.clientWidth * (compact ? .44 : .52) + 48)) + 'px';
      return;
    }
    const usableWidth = Math.max(44, waiting.clientWidth - TRAY_GAP * 2);
    trayUnit = Math.max(1, Math.min(48, usableWidth / 6.2));
    const verticalUmbrella = pieces.some(piece => piece.id === 'umbrella' && piece.rot % 2);
    const interiorHeight = pieces.length ? (verticalUmbrella ? 4 : 3.15) * trayUnit : 44;
    traySlots = new Map();
    for (const piece of pieces) {
      const pose = { ...TRAY_POSES[trayPose][piece.id] };
      if (verticalUmbrella) {
        const positions = { umbrella: [.16, .50], cake: [.45, .30], gift: [.73, .63], shoes: [.45, .88] };
        [pose.x, pose.y] = positions[piece.id];
        if (piece.id === 'umbrella') pose.angle = trayPose === 1 ? 4 : -4;
      }
      const [w, h] = Rules.SHAPES[piece.id];
      const gripW = Math.max(44, w * trayUnit - 6);
      const gripH = Math.max(44, h * trayUnit - 6);
      const radians = (piece.rot * 90 + pose.angle) * Math.PI / 180;
      const hitW = Math.abs(gripW * Math.cos(radians)) + Math.abs(gripH * Math.sin(radians));
      const hitH = Math.abs(gripW * Math.sin(radians)) + Math.abs(gripH * Math.cos(radians));
      const cx = Math.max(hitW / 2, Math.min(usableWidth - hitW / 2, pose.x * usableWidth));
      const cy = Math.max(hitH / 2, Math.min(interiorHeight - hitH / 2, pose.y * interiorHeight));
      // 只重叠边缘；实际拾取区域随物件转动，透明包围盒不拦截下层物件。
      traySlots.set(piece.id, { x: cx - hitW / 2, y: cy - hitH / 2, w: hitW, h: hitH, gripW, gripH, angle: pose.angle, z: pose.z });
    }
    waiting.style.height = Math.ceil(interiorHeight + TRAY_GAP * 2 + 2) + 'px';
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
    // 给最长物件的竖向摆放留出预算，旋转时纸箱尺寸不来回跳动。
    const longestSide = Math.max(...Object.values(Rules.SHAPES).flat());
    const trayBudget = pile3d ? waiting.offsetHeight : Math.max(waiting.offsetHeight, longestSide * trayUnit + TRAY_GAP * 2 + 2);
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
    const [width, height] = Rules.SHAPES[piece.id];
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
    for (const [id, button] of buttons) button.classList.toggle('obstacle', result.conflicts.includes(id));
    return result;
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
    for (const [id, chip] of inventoryButtons) {
      chip.hidden = !!pieceById(id)?.inBox;
      chip.disabled = phase !== 'playing' || paused || !!dragging;
      chip.setAttribute('aria-pressed', String(id === selectedId));
    }
    pile3d?.select(selectedId);
  }
  function render() {
    // 重玩和通关后撤销时，先恢复待装区的布局再测量，避免隐藏区宽度为零导致排布无法结束。
    shell.classList.remove('finished');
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
    const reviewHash = level.id === 1 ? 'firstplay' : 'secondplay';
    document.querySelectorAll('a[href*="#firstplay"],a[href*="#secondplay"]').forEach(link => { link.href = '管理后台.html#' + reviewHash; });
    arrangeTray();
    fitCartonToViewport();
    shell.classList.toggle('finished', phase === 'finished');
    const { unitX, unitY } = boardMetrics();
    state.pieces.forEach(piece => {
      let button = buttons.get(piece.id);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'piece';
        button.dataset.id = piece.id;
        const img = document.createElement('img');
        img.src = 'assets/' + piece.id + '.svg';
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
      if (pile3d && pieceImage.dataset.model !== '3d') { pieceImage.src = pile3d.packingImage(piece.id); pieceImage.dataset.model = '3d'; }
      else if (!pile3d && pieceImage.dataset.model === '3d') { pieceImage.src = 'assets/' + piece.id + '.svg'; delete pieceImage.dataset.model; }
      const parent = piece.inBox ? grid : waiting;
      if (button.parentElement !== parent) parent.append(button);
      const { w, h } = Rules.size(piece);
      button.dataset.rot = String(piece.rot);
      button.setAttribute('aria-label', piece.name + (piece.inBox ? '，第' + (piece.y + 1) + '行，第' + (piece.x + 1) + '列' : '，待装入') + '，' + w + '格宽' + h + '格高，朝向' + piece.rot * 90 + '度');
      button.tabIndex = pile3d && !piece.inBox ? -1 : 0;
      if (pile3d && !piece.inBox) button.setAttribute('aria-hidden', 'true');
      else button.removeAttribute('aria-hidden');
      if (piece.inBox) {
        Object.assign(button.style, { left: piece.x / level.cols * 100 + '%', top: piece.y / level.rows * 100 + '%', width: w / level.cols * 100 + '%', height: h / level.rows * 100 + '%' });
        button.style.removeProperty('z-index');
        renderArtwork(button, piece, unitX, unitY);
      } else if (!pile3d) {
        const slot = traySlots.get(piece.id);
        Object.assign(button.style, { left: TRAY_GAP + slot.x + 'px', top: TRAY_GAP + slot.y + 'px', width: slot.w + 'px', height: slot.h + 'px', zIndex: String(slot.z) });
        button.style.setProperty('--grip-width', slot.gripW + 'px');
        button.style.setProperty('--grip-height', slot.gripH + 'px');
        renderArtwork(button, piece, trayUnit, trayUnit);
      } else {
        button.style.removeProperty('z-index');
        renderArtwork(button, piece, trayUnit, trayUnit);
      }
    });
    if (pile3d) {
      for (const piece of state.pieces) {
        if (!inventoryButtons.has(piece.id)) {
          const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'inventory-chip'; chip.dataset.id = piece.id;
          chip.setAttribute('aria-label', '选中或拖出' + piece.name + '，也可用键盘放入纸箱');
          const image = document.createElement('img'); image.src = pile3d.packingImage(piece.id); image.alt = '';
          const name = document.createElement('span'); name.textContent = piece.name.replace('草莓', '').replace('长柄', '').replace('礼物', '礼');
          chip.append(image, name);
          chip.addEventListener('pointerdown', event => beginPieceDrag(event, chip, 'inventory'));
          chip.addEventListener('click', () => { if (!dragging && !paused && phase === 'playing') select(piece.id); });
          chip.addEventListener('focus', () => { if (!paused && phase === 'playing') select(piece.id); });
          chip.addEventListener('keydown', onPieceKey);
          inventory.append(chip); inventoryButtons.set(piece.id, chip);
        }
      }
      pile3d.sync(state.pieces, { selectedId });
      inventory.hidden = !state.pieces.some(piece => !piece.inBox);
    }
    $('moveCount').textContent = state.moves + ' 步';
    const remaining = state.pieces.filter(piece => !piece.inBox).length;
    $('packedNote').hidden = remaining !== 0;
    $('trayHeading').textContent = remaining ? '待装物品' : '全部装好了';
    $('targetState').textContent = remaining ? remaining + (pile3d ? ' 件待装 · 拖动试试' : ' 件待装 · 拿起再整理') : '4 / 4 件已装入';
    $('emptyBoxHint').hidden = remaining !== state.pieces.length;
    $('result').hidden = phase !== 'finished';
    $('nextBtn').hidden = !Rules.getLevel(level.id + 1);
    $('nextBtn').textContent = '接第' + (level.id === 1 ? '二' : level.id + 1) + '单';
    $('replayBtn').textContent = level.id === 1 ? '再装一次' : '再试一种摆法';
    $('resultFootnote').textContent = level.id === 1 ? '下一单，换个窄箱试试。' : '第二单完成 · 也可以换个摆法再来一次。';
    if (phase === 'finished') {
      carton.classList.add('closing', 'taping', 'labeling');
      $('resultText').textContent = state.moves + ' 步，四件物品都装好了。';
    }
    updateControls();
  }
  function select(id) {
    if (phase !== 'playing' || paused) return;
    if (keyboardPlacement && keyboardPlacement.id !== id) { keyboardPlacement = null; clearPreview(); }
    selectedId = id;
    updateControls();
    const piece = pieceById(id);
    const { w, h } = Rules.size(piece);
    say(piece.name + ' · ' + w + ' × ' + h + ' 格。' + (w > level.cols || h > level.rows ? '这个方向太长了，点“旋转”试试。' : !piece.inBox ? '拖进纸箱，或点箱内的落点。' : '拖动调整位置，或点箱内的落点。'));
  }
  function commit(next, message) {
    if (next === state) return false;
    history.push(Rules.clone(state));
    if (history.length > 100) history.shift();
    state = next;
    keyboardPlacement = null;
    clearPreview();
    save();
    render();
    say(message || '这个位置，刚刚好。', 'good');
    if (Rules.solved(state)) startSealing();
    return true;
  }
  function cancelDrag(silent = false) {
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
    event.preventDefault();
    stopPileMotion();
    if (!physical) button.focus({ preventScroll: true });
    selectedId = button.dataset.id;
    keyboardPlacement = null;
    clearPreview();
    // 触摸热区可能比物件占位更大；用实际插画区域计算抓取点，避免从待装区拖入时横向跳格。
    const artRect = physical ? button.getBoundingClientRect() : button.querySelector('.piece-art').getBoundingClientRect();
    const fromInventory = physical === 'inventory';
    const fractions = {
      x: fromInventory ? .5 : Math.max(0, Math.min(1, (event.clientX - artRect.left) / Math.max(1, artRect.width))),
      y: fromInventory ? .5 : Math.max(0, Math.min(1, (event.clientY - artRect.top) / Math.max(1, artRect.height)))
    };
    dragging = { pointerId: event.pointerId, id: selectedId, button, startX: event.clientX, startY: event.clientY,
      fractionX: fractions.x, fractionY: fractions.y,
      moved: false, ghost: null, candidate: null, physical: physical === true, captureTarget: physical === true ? waiting : button };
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
      img.src = pile3d ? pile3d.packingImage(piece.id) : 'assets/' + piece.id + '.svg';
      img.alt = '';
      current.ghost.append(img);
      document.body.append(current.ghost);
      current.button.classList.add('is-dragging');
    }
    if (current.physical) {
      pile3d.drag(event.clientX, event.clientY, !overTray);
      current.ghost.hidden = overTray;
      if (overTray) { current.candidate = { rearrange: true, valid: true }; clearPreview(); say('松手自然落下；拖出托盘可装箱。'); return; }
    }
    const left = event.clientX - current.fractionX * width;
    const top = event.clientY - current.fractionY * height;
    Object.assign(current.ghost.style, { left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px' });
    renderArtwork(current.ghost, piece, unitX, unitY, 0);
    const x = Math.round((left - rect.left) / unitX);
    const y = Math.round((top - rect.top) / unitY);
    const overlaps = left < rect.right && left + width > rect.left && top < rect.bottom && top + height > rect.top;
    current.candidate = piece.inBox && overTray ? { takeOut: true, valid: true } : { x, y, ...Rules.fits(state, piece.id, x, y) };
    waiting.classList.toggle('receiving', !!current.candidate.takeOut);
    if (current.candidate.takeOut) { clearPreview(); say('松手，把' + piece.name + '先拿出来。'); return; }
    if (overlaps && x > -w && y > -h && x < level.cols && y < level.rows) {
      showPreview(piece, x, y);
      if (!current.candidate.valid) say(current.candidate.reason === 'occupied' ? '这里还有包裹，先给它腾出位置。' : '超出纸箱了，往里挪一点。', 'warning');
      else say('松手放下' + piece.name + '。', 'good');
    } else { clearPreview(); say('把包裹放进纸箱里。'); }
  }
  function endDrag(event) {
    if (!dragging || event.pointerId !== dragging.pointerId) return;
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
      const original = current.button.getBoundingClientRect();
      if (current.ghost) {
        current.ghost.classList.add('returning');
        current.ghost.style.left = original.left + 'px';
        current.ghost.style.top = original.top + 'px';
        setTimeout(() => current.ghost.remove(), reducedMotion ? 0 : 240);
      }
      current.button.classList.remove('snap-back');
      void current.button.offsetWidth;
      current.button.classList.add('snap-back');
      say(candidate && candidate.reason === 'occupied' ? '这里放不下。没关系，包裹回到原位了。' : '放在纸箱里面就好，包裹已回到原位。', 'warning');
      updateControls();
    }
  }
  function rotateSelected() {
    if (phase !== 'playing' || paused || dragging || !selectedId) return;
    const piece = pieceById(selectedId);
    const next = Rules.rotate(state, selectedId);
    if (next === state) {
      buttons.get(selectedId).classList.add('snap-back');
      say('转过来会碰到其他包裹，先腾出空间。', 'warning');
      return;
    }
    const square = Rules.SHAPES[piece.id][0] === Rules.SHAPES[piece.id][1];
    commit(next, piece.name + '顺时针转了 90°。' + (square ? '仍占 2 × 2 格。' : ''));
    (pile3d && !pieceById(selectedId).inBox ? inventoryButtons.get(selectedId) : buttons.get(selectedId))?.focus({ preventScroll: true });
  }
  function undo() {
    if (paused || phase === 'sealing' || !history.length || dragging) return;
    winToken += 1;
    timers.forEach(clearTimeout); timers = [];
    state = history.pop();
    phase = 'playing';
    keyboardPlacement = null;
    carton.classList.remove('closing', 'taping', 'labeling');
    save(); clearPreview(); render();
    say('回到上一步了，继续试试。');
  }
  function startSealing() {
    if (phase !== 'playing') return;
    phase = 'sealing';
    selectedId = null;
    updateControls();
    say('刚好装下。把这一箱封好……', 'good');
    const token = ++winToken;
    const later = (delay, fn) => timers.push(setTimeout(() => { if (winToken === token) fn(); }, reducedMotion ? delay / 10 : delay));
    later(160, () => carton.classList.add('closing'));
    later(850, () => { carton.classList.add('taping'); say('拉好胶带……', 'good'); });
    later(1450, () => { carton.classList.add('labeling'); say('贴好运单，准备出发。', 'good'); });
    later(2000, () => {
      phase = 'finished'; save(); render();
      $('resultTitle').setAttribute('tabindex', '-1');
      $('resultTitle').focus({ preventScroll: true });
    });
  }
  function reset() {
    stopPileMotion();
    trayPose = 0;
    winToken += 1;
    timers.forEach(clearTimeout); timers = [];
    cancelDrag(true);
    state = Rules.createState(level.id); history = []; selectedId = null; keyboardPlacement = null; phase = 'playing'; hintIndex = 0;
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
      status.textContent = config.id === level.id ? '正在装' : progress.completed.includes(config.id) ? '已完成 · 可重玩' : '去装这一箱';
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
    save(); stopPileMotion(); cancelDrag(true);
    winToken++; timers.forEach(clearTimeout); timers = [];
    level = config; KEY = saveKey(id); selectedId = null; keyboardPlacement = null; hintIndex = 0;
    restore(); artworkAngles.clear(); current3dLayouts = [];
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
    pile3d?.setPaused(true);
    $(id).hidden = false;
    shell.inert = true;
    $(id).querySelector('button').focus();
  }
  function closeDialogs() {
    $('pauseOverlay').hidden = true; $('resetOverlay').hidden = true; $('levelOverlay').hidden = true;
    paused = false; shell.inert = false;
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
  grid.addEventListener('click', event => {
    if (event.target !== grid && event.target !== $('dropPreview')) return;
    if (!selectedId || paused || phase !== 'playing' || dragging) return;
    const { rect, unitX, unitY } = boardMetrics();
    const x = Math.floor((event.clientX - rect.left) / unitX);
    const y = Math.floor((event.clientY - rect.top) / unitY);
    const result = Rules.fits(state, selectedId, x, y);
    if (result.valid) commit(Rules.place(state, selectedId, x, y));
    else say('从这里放不下。可以继续拖动调整。', 'warning');
  });
  window.addEventListener('pointermove', moveDrag, { passive: false });
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', event => { if (dragging && event.pointerId === dragging.pointerId) cancelDrag(); });
  window.addEventListener('blur', () => cancelDrag(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelDrag(true); save(); } });
  window.addEventListener('resize', () => { stopPileMotion(); cancelDrag(true); keyboardPlacement = null; clearPreview(); render(); });
  window.addEventListener('pagehide', save);
  document.addEventListener('keydown', event => {
    if (paused) {
      const overlay = [...document.querySelectorAll('.overlay')].find(element => !element.hidden);
      if (event.key === 'Escape') { event.preventDefault(); closeDialogs(); }
      if (event.key === 'Tab') {
        const focusable = [...overlay.querySelectorAll('button,a[href]')];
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
    trayPose = (trayPose + 1) % TRAY_POSES.length;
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
  bindAction('hintBtn', () => {
    closeDialogs();
    const hints = level.hints;
    say(hints[Math.min(hintIndex++, hints.length - 1)]);
  });
  function physicalLayouts(layouts) {
    current3dLayouts = layouts;
    for (const layout of layouts) {
      const button = buttons.get(layout.id); if (!button || pieceById(layout.id)?.inBox) continue;
      Object.assign(button.style, { left: layout.x + 'px', top: layout.y + 'px', width: Math.max(44, layout.w) + 'px', height: Math.max(44, layout.h) + 'px' });
    }
  }
  function createPhysicalTray() {
    try {
      pile3d = window.ParcelPile3D?.create({ container: waiting, reducedMotion, storageId: level.id, onFrame: physicalLayouts, onError: fallbackTray }) || null;
    } catch (error) { pile3d = null; }
    if (!pile3d) { inventory.hidden = true; return; }
    waiting.addEventListener('pointerdown', event => {
      if (!pile3d || !event.target.classList.contains('pile-canvas') || paused || dragging || phase !== 'playing') return;
      const hit = pile3d.pick(event.clientX, event.clientY);
      if (hit && buttons.has(hit.id)) beginPieceDrag(event, buttons.get(hit.id), true);
    });
    window.addEventListener('resize', () => pile3d?.resize());
    Object.defineProperty(window, 'ParcelExperience', { configurable: true, value: Object.freeze({
      inspect: () => ({ mode: pile3d ? '3d' : '2d', levelId: level.id, cols: level.cols, rows: level.rows, state: Rules.clone(state), historyLength: history.length, completed: [...progress.completed], phase, paused, selectedId, dragging: dragging?.id || null, ...pile3d?.diagnostics(), layouts: current3dLayouts.map(l => ({ ...l })) }),
      hitTest: (x, y) => pile3d?.pick(x, y)?.id || null
    }) });
  }
  function fallbackTray() {
    cancelDrag(true); pile3d?.dispose(); pile3d = null;
    waiting.classList.remove('pile-3d'); waiting.querySelector('.pile-canvas')?.remove();
    inventory.hidden = true; render(); say('当前设备已切回平面模式，可以继续装箱。');
  }
  createPhysicalTray();
  render();
  if (Rules.solved(state)) save();
  if (phase === 'finished') say('这一箱已经装好了。');
  else if (state.moves) say('上次的摆放保留好了，接着装。');
  else say(level.intro);
  if (storageUnavailable) { $('gentleNote').textContent = '浏览器未允许保存；刷新后可能需要重新开始。'; $('gentleNote').classList.add('storage-warning'); }
}());
