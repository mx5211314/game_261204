(function (root) {
  'use strict';
  // 规则与画面分离，浏览器可直接打开，也可用 Node 验证关卡。
  const COLS = 4;
  const ROWS = 4;
  const LEVELS = [
    {
      id: 1, title: '从空箱开始', cols: 4, rows: 4,
      subtitle: '四件物品，怎么摆才能一箱装下？',
      note: '蛋糕、礼盒、鞋盒和长柄伞，一箱带走。',
      intro: '拖起物件放进纸箱；被挡住时，也可从下方名称拖出。',
      hints: ['先给长柄伞留出一整排或一整列，竖放也可以。', '蛋糕和礼盒各占 2 × 2 格，可以并排放在纸箱上方。', '鞋盒横放在剩下的一排；如果卡住，可以先拿出来重新摆。']
    },
    {
      id: 2, title: '转个方向', cols: 3, rows: 5,
      subtitle: '箱子变窄了，这次怎么放长柄伞？',
      note: '今天换个窄箱，还是这四件东西，一起带走。',
      intro: '先拿一件试试。放不下时，换个方向想一想。',
      hints: ['箱子只有三格宽，长柄伞有四格长。试着转个方向。', '给竖着的伞留一整列，蛋糕和礼盒可以在旁边上下摆。', '一种摆法：伞放最左列的上四格，蛋糕和礼盒靠右上下摆，鞋盒放最下面。']
    }
  ];
  const SHAPES = { cake: [2, 2], gift: [2, 2], shoes: [2, 1], umbrella: [4, 1] };
  const PIECES = [
    { id: 'cake', name: '草莓蛋糕', x: 0, y: 0, rot: 0, inBox: false },
    { id: 'gift', name: '礼物盒', x: 0, y: 0, rot: 0, inBox: false },
    { id: 'shoes', name: '鞋盒', x: 0, y: 0, rot: 0, inBox: false },
    { id: 'umbrella', name: '长柄伞', x: 0, y: 0, rot: 0, inBox: false }
  ];
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function getLevel(id = 1) { return LEVELS.find(level => level.id === id); }
  function levelId(state) { return state.levelId === undefined ? 1 : state.levelId; }
  function board(state) { return getLevel(levelId(state)); }
  function createState(id = 1) {
    if (!getLevel(id)) throw new RangeError('未知关卡');
    return { levelId: id, pieces: clone(PIECES), moves: 0 };
  }
  function size(piece) { const shape = SHAPES[piece.id]; return piece.rot % 2 ? { w: shape[1], h: shape[0] } : { w: shape[0], h: shape[1] }; }
  function fits(state, id, x, y, rot) {
    const config = board(state);
    const source = state.pieces.find(piece => piece.id === id);
    if (!source || !Number.isInteger(x) || !Number.isInteger(y)) return { valid: false, reason: 'outside', conflicts: [] };
    const { w, h } = size({ ...source, rot: rot === undefined ? source.rot : rot });
    if (x < 0 || y < 0 || x + w > config.cols || y + h > config.rows) return { valid: false, reason: 'outside', conflicts: [] };
    const conflicts = state.pieces.filter(piece => {
      if (!piece.inBox || piece.id === id) return false;
      const other = size(piece);
      return x < piece.x + other.w && x + w > piece.x && y < piece.y + other.h && y + h > piece.y;
    }).map(piece => piece.id);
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
    if (!state || !getLevel(levelId(state)) || !Array.isArray(state.pieces) || state.pieces.length !== PIECES.length || !Number.isInteger(state.moves) || state.moves < 0 || state.moves > 100000) return false;
    const ids = new Set();
    for (const piece of state.pieces) {
      if (!piece || !Object.hasOwn(SHAPES, piece.id) || ids.has(piece.id) || typeof piece.inBox !== 'boolean' || ![0, 1, 2, 3].includes(piece.rot) || !Number.isInteger(piece.x) || !Number.isInteger(piece.y)) return false;
      ids.add(piece.id);
    }
    return state.pieces.every(piece => !piece.inBox || fits(state, piece.id, piece.x, piece.y).valid);
  }
  const api = { COLS, ROWS, LEVELS, getLevel, levelId, board, SHAPES, createState, size, fits, place, rotate, takeOut, solved, validState, clone };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ParcelPuzzle = api;
}(typeof globalThis === 'object' ? globalThis : this));
