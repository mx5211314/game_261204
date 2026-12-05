(function (root) {
  'use strict';
  // 规则与画面分离，浏览器可直接打开，也可用 Node 验证关卡。
  const COLS = 4;
  const ROWS = 4;
  const TRAY_LIMITS = Object.freeze({ maxItems: 10, maxLayers: 2 });
  // 可创建独立规则实例；同编号的方案覆盖该实例的关卡，不重复注册订单。
  function createRules({ catalog: additionalCatalog = {}, levels: additionalLevels = [] } = {}) {
  const CATALOG = {
    cake: { name: '草莓蛋糕', shape: [2, 2] },
    gift: { name: '礼物盒', shape: [2, 2] },
    shoes: { name: '鞋盒', shape: [2, 1] },
    umbrella: { name: '长柄伞', shape: [4, 1] },
    books: { name: '两本书', shape: [2, 1] },
    camera: { name: '小相机', shape: [1, 1] },
    blocks: { name: 'L形积木', shape: [2, 2], cells: [[0, 0], [0, 1], [1, 1]] },
    thermos: { name: '保温水壶', shape: [3, 1] },
    lamp: { name: 'T形露营灯', shape: [3, 2], cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
    blocksRose: { name: '粉色L形积木', shape: [2, 2], cells: [[0, 0], [0, 1], [1, 1]] },
    tea: { name: '小茶罐', shape: [1, 1] },
    cup: { name: '马克杯', shape: [1, 1] },
    ...additionalCatalog
  };
  const baseLevels = [
    {
      id: 1, revision: 1, title: '从空箱开始', cols: 4, rows: 4,
      items: ['cake', 'gift', 'shoes', 'umbrella'],
      subtitle: '四件物品，怎么摆才能一箱装下？',
      note: '蛋糕、礼盒、鞋盒和长柄伞，一箱带走。',
      intro: '直接拖起托盘里的物品，放进纸箱。',
      hints: ['先给长柄伞留出一整排或一整列，竖放也可以。', '蛋糕和礼盒各占 2 × 2 格，可以并排放在纸箱上方。', '鞋盒横放在剩下的一排；如果卡住，可以先拿出来重新摆。']
    },
    {
      id: 2, revision: 2, title: '周末大打包', cols: 5, rows: 4,
      items: ['cake', 'gift', 'shoes', 'umbrella', 'books', 'camera', 'blocks'],
      subtitle: '七件东西，一格也不能浪费。',
      note: '相机、书和积木也带上，装满这一箱。',
      intro: '多了三件新东西，直接从托盘里拿起来试试。',
      hints: ['L形积木的缺口可以放别的东西，不要把它当成方盒子。', '小相机只占一格，可以补进积木的缺口。先考虑大件的位置。', '先把两个方盒拼成一块，再给长伞和两件长条留出位置；最后用积木和相机补齐。']
    },
    {
      id: 3, revision: 1, title: '出门露营', cols: 5, rows: 4,
      items: ['cake', 'shoes', 'books', 'camera', 'blocks', 'thermos', 'lamp'],
      fixed: [{ id: 'icepack', name: '固定冰袋', x: 1, y: 1, cells: [[0, 0]] }],
      subtitle: '冰袋已经固定好，其余七件怎么装？',
      note: '冰袋别动，灯和水壶也得带上。',
      intro: '冰袋已固定。把其余七件围着它装好，物品都可以旋转。',
      hints: ['冰袋周围不连成大块，先给蛋糕留出两行两列。', '试试把长水壶竖在最右边。', 'T形灯下方的两个空角可以与积木、书拼起来。']
    },
    {
      id: 4, revision: 1, title: '玩具收纳日', cols: 5, rows: 4, pace: '熟悉的形状',
      items: ['lamp', 'blocks', { id: 'blocks-2', type: 'blocks', name: '另一组L形积木' }, 'gift', 'books', { id: 'books-2', type: 'books', name: '另一摞书' }, 'camera', { id: 'camera-2', type: 'camera', name: '另一台相机' }],
      subtitle: '熟悉的形状，这次有两件。', note: '两组积木、两摞书，两台相机也各有位置。', intro: '同样的物品也能分别拿起，先想想L形缺口怎样拼在一起。'
    },
    {
      id: 5, revision: 1, title: '玩具寄给你', cols: 5, rows: 5, pace: '拼合挑战',
      items: ['blocks', 'blocksRose', 'gift', 'cake', 'lamp', 'thermos', 'books', 'shoes'],
      subtitle: '粉色积木来了，和老朋友拼一箱。', note: '粉色与木色积木都是L形，各自占三格。', intro: '箱子多了一行，物品也换了组合。先给大方盒留出完整空间。'
    },
    {
      id: 6, revision: 1, title: '茶点时间', cols: 4, rows: 4, pace: '轻松一箱',
      items: ['cake', 'gift', 'books', 'tea', 'cup', { id: 'tea-2', type: 'tea', name: '另一罐茶' }, { id: 'cup-2', type: 'cup', name: '第二只马克杯' }, { id: 'cup-3', type: 'cup', name: '第三只马克杯' }],
      subtitle: '留一格空隙，慢慢装好下午茶。', note: '茶罐和杯子各占一格，不用把空隙填满。', intro: '这一箱轻松一点。杯子和茶罐都是一格，装下全部物品就好。'
    },
    {
      id: 7, revision: 1, title: '长条太多了', cols: 5, rows: 5, pace: '长短搭配',
      items: ['umbrella', 'thermos', { id: 'thermos-2', type: 'thermos', name: '另一只水壶' }, 'books', { id: 'books-2', type: 'books', name: '另一摞书' }, 'shoes', { id: 'shoes-2', type: 'shoes', name: '另一只鞋盒' }, 'cake', 'blocks'],
      subtitle: '长伞、水壶和书，横着还是竖着？', note: '先给长件留通道，再用短件补齐。', intro: '九件里有七件长条。试着按长短分区，不必都朝同一个方向。'
    },
    {
      id: 8, revision: 1, title: '箱角有占位', cols: 5, rows: 5, pace: '绕开箱角',
      items: ['cake', 'gift', 'lamp', 'blocks', 'thermos', 'books', 'camera', 'cup', 'tea'],
      fixed: [{ id: 'corner-parcel', name: '固定角落包裹', x: 0, y: 0, cells: [[0, 0], [1, 0]] }],
      subtitle: '左上角两格，已经有人住了。', note: '角落包裹已封好，围着它装其余九件。', intro: '左上角的包裹固定占两格。给蛋糕和礼物盒另找一块完整空间。'
    },
    {
      id: 9, revision: 1, title: '帮朋友搬家', cols: 5, rows: 5, pace: '十件综合',
      items: ['cake', 'gift', 'blocks', 'blocksRose', 'thermos', 'books', 'shoes', { id: 'books-2', type: 'books', name: '朋友的另一摞书' }, 'camera', 'cup'],
      subtitle: '十件熟悉的小东西，一起带走。', note: '同类物品各自拿放，先拿大件再补空角。', intro: '这是十件的综合整理。托盘大小不变，可以先拿上层，或晃一晃。'
    },
    {
      id: 10, revision: 1, title: '一箱全带走', cols: 5, rows: 5, pace: '最后一箱',
      items: ['cake', 'lamp', 'blocks', 'blocksRose', 'books', 'shoes', { id: 'books-2', type: 'books', name: '另一摞书' }, 'tea', 'cup', 'camera'],
      fixed: [{ id: 'corner-parcel', name: '固定角落包裹', x: 3, y: 4, cells: [[0, 0], [1, 0]] }],
      subtitle: '这次，把熟悉的轮廓全用起来。', note: '右下角两格固定，十件小物都要找到家。', intro: '最后一箱没有新规则。用已经熟悉的旋转、拼角和留空间，把它们全带走。'
    }
  ];
  const LEVELS = [...new Map([...baseLevels, ...additionalLevels].map(level => [level.id, level])).values()];
  const SHAPES = Object.fromEntries(Object.entries(CATALOG).map(([id, definition]) => [id, definition.shape]));
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function getLevel(id = 1) { return LEVELS.find(level => level.id === id); }
  function levelId(state) { return state.levelId === undefined ? 1 : state.levelId; }
  function board(state) { return getLevel(levelId(state)); }
  function itemDefinitions(id) {
    return getLevel(id).items.map(item => typeof item === 'string' ? { id: item, type: item } : item);
  }
  function createState(id = 1) {
    if (!getLevel(id)) throw new RangeError('未知关卡');
    if (getLevel(id).items.length > TRAY_LIMITS.maxItems) throw new RangeError('每关最多 ' + TRAY_LIMITS.maxItems + ' 件物品，请调整组合');
    return { levelId: id, pieces: itemDefinitions(id).map(item => ({ id: item.id, type: item.type, name: item.name || CATALOG[item.type].name, x: 0, y: 0, rot: item.rot || 0, inBox: false })), moves: 0 };
  }
  function type(piece) { return piece.type || piece.id; }
  function size(piece) { const shape = SHAPES[type(piece)]; return piece.rot % 2 ? { w: shape[1], h: shape[0] } : { w: shape[0], h: shape[1] }; }
  function cells(piece) {
    const definition = CATALOG[type(piece)];
    let [w, h] = definition.shape;
    let points = definition.cells ? definition.cells.map(cell => [...cell]) : Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)]);
    for (let turn = 0; turn < piece.rot; turn++) {
      points = points.map(([x, y]) => [h - 1 - y, x]); [w, h] = [h, w];
    }
    return points;
  }
  // 用实际占格轮廓裁剪按钮，缺口中的物件可直接拿取。
  function outline(piece) {
    const points = cells(piece); const edges = new Map();
    for (const [x, y] of points) for (const [from, to] of [[[x, y], [x + 1, y]], [[x + 1, y], [x + 1, y + 1]], [[x + 1, y + 1], [x, y + 1]], [[x, y + 1], [x, y]]]) {
      const reverse = to.join(',') + ':' + from.join(',');
      if (edges.has(reverse)) edges.delete(reverse); else edges.set(from.join(',') + ':' + to.join(','), [from, to]);
    }
    const path = []; const first = edges.values().next().value[0]; let cursor = first;
    for (let n = 0; n <= edges.size; n++) {
      path.push(cursor); const edge = [...edges.values()].find(([from]) => from[0] === cursor[0] && from[1] === cursor[1]);
      if (!edge) break; cursor = edge[1]; if (cursor[0] === first[0] && cursor[1] === first[1]) break;
    }
    const { w, h } = size(piece);
    return 'polygon(' + path.map(([x, y]) => x / w * 100 + '% ' + y / h * 100 + '%').join(',') + ')';
  }
  function fits(state, id, x, y, rot) {
    const config = board(state);
    const source = state.pieces.find(piece => piece.id === id);
    if (!source || !Number.isInteger(x) || !Number.isInteger(y)) return { valid: false, reason: 'outside', conflicts: [] };
    const { w, h } = size({ ...source, rot: rot === undefined ? source.rot : rot });
    if (x < 0 || y < 0 || x + w > config.cols || y + h > config.rows) return { valid: false, reason: 'outside', conflicts: [] };
    const occupied = new Set(cells({ ...source, rot: rot === undefined ? source.rot : rot }).map(([cx, cy]) => (x + cx) + ',' + (y + cy)));
    const conflicts = state.pieces.filter(piece => {
      if (!piece.inBox || piece.id === id) return false;
      return cells(piece).some(([cx, cy]) => occupied.has((piece.x + cx) + ',' + (piece.y + cy)));
    }).map(piece => piece.id);
    for (const fixed of config.fixed || []) {
      const occupiedCells = fixed.cells || [[0, 0]];
      if (occupiedCells.some(([cx, cy]) => occupied.has((fixed.x + cx) + ',' + (fixed.y + cy)))) conflicts.push('fixed:' + fixed.id);
    }
    return { valid: !conflicts.length, reason: conflicts.length ? 'occupied' : '', conflicts };
  }
  function place(state, id, x, y) {
    const piece = state.pieces.find(item => item.id === id);
    if (!piece || !fits(state, id, x, y).valid || (piece.inBox && piece.x === x && piece.y === y)) return state;
    const next = clone(state);
    Object.assign(next.pieces.find(item => item.id === id), { x, y, inBox: true });
    next.moves += 1;
    return next;
  }
  function rotate(state, id) {
    const piece = state.pieces.find(item => item.id === id);
    if (!piece) return state;
    const rot = (piece.rot + 1) % 4;
    const before = size(piece);
    const after = size({ ...piece, rot });
    const config = board(state);
    const x = Math.max(0, Math.min(config.cols - after.w, Math.round(piece.x + (before.w - after.w) / 2)));
    const y = Math.max(0, Math.min(config.rows - after.h, Math.round(piece.y + (before.h - after.h) / 2)));
    if (piece.inBox && !fits(state, id, x, y, rot).valid) return state;
    const next = clone(state);
    Object.assign(next.pieces.find(item => item.id === id), { rot, ...(piece.inBox ? { x, y } : {}) });
    next.moves += 1;
    return next;
  }
  function takeOut(state, id) {
    const piece = state.pieces.find(item => item.id === id);
    if (!piece || !piece.inBox) return state;
    const next = clone(state);
    Object.assign(next.pieces.find(item => item.id === id), { inBox: false, x: 0, y: 0 });
    next.moves += 1;
    return next;
  }
  function solved(state) { return state.pieces.every(piece => piece.inBox) && validState(state); }
  function validState(state) {
    if (!state || !getLevel(levelId(state)) || !Array.isArray(state.pieces) || state.pieces.length > TRAY_LIMITS.maxItems || state.pieces.length !== board(state).items.length || !Number.isInteger(state.moves) || state.moves < 0 || state.moves > 100000) return false;
    const expected = new Map(itemDefinitions(levelId(state)).map(item => [item.id, item.type]));
    const ids = new Set();
    for (const piece of state.pieces) {
      if (!piece || !expected.has(piece.id) || expected.get(piece.id) !== type(piece) || ids.has(piece.id) || typeof piece.inBox !== 'boolean' || ![0, 1, 2, 3].includes(piece.rot) || !Number.isInteger(piece.x) || !Number.isInteger(piece.y)) return false;
      ids.add(piece.id);
    }
    return state.pieces.every(piece => !piece.inBox || fits(state, piece.id, piece.x, piece.y).valid);
  }
  return { COLS, ROWS, TRAY_LIMITS, LEVELS, CATALOG, getLevel, levelId, board, type, cells, outline, SHAPES, createState, size, fits, place, rotate, takeOut, solved, validState, clone, createRules };
  }
  const api = createRules();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ParcelPuzzle = api;
}(typeof globalThis === 'object' ? globalThis : this));
