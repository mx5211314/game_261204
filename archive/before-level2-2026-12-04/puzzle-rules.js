(function (root) {
  'use strict';
  // 规则与画面分离，浏览器可直接打开，也可用 Node 验证关卡。
  const COLS = 4;
  const ROWS = 4;
  const SHAPES = { cake: [2, 2], gift: [2, 2], shoes: [2, 1], umbrella: [4, 1] };
  const PIECES = [
    { id: 'cake', name: '草莓蛋糕', x: 0, y: 0, rot: 0, inBox: false },
    { id: 'gift', name: '礼物盒', x: 0, y: 0, rot: 0, inBox: false },
    { id: 'shoes', name: '鞋盒', x: 0, y: 0, rot: 0, inBox: false },
    { id: 'umbrella', name: '长柄伞', x: 0, y: 0, rot: 0, inBox: false }
  ];
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function createState() { return { pieces: clone(PIECES), moves: 0 }; }
  function size(piece) { const shape = SHAPES[piece.id]; return piece.rot % 2 ? { w: shape[1], h: shape[0] } : { w: shape[0], h: shape[1] }; }
  function fits(state, id, x, y, rot) {
    const source = state.pieces.find(piece => piece.id === id);
    if (!source || !Number.isInteger(x) || !Number.isInteger(y)) return { valid: false, reason: 'outside', conflicts: [] };
    const { w, h } = size({ ...source, rot: rot === undefined ? source.rot : rot });
    if (x < 0 || y < 0 || x + w > COLS || y + h > ROWS) return { valid: false, reason: 'outside', conflicts: [] };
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
    const x = Math.max(0, Math.min(COLS - after.w, Math.round(piece.x + (before.w - after.w) / 2)));
    const y = Math.max(0, Math.min(ROWS - after.h, Math.round(piece.y + (before.h - after.h) / 2)));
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
    if (!state || !Array.isArray(state.pieces) || state.pieces.length !== PIECES.length || !Number.isInteger(state.moves) || state.moves < 0 || state.moves > 100000) return false;
    const ids = new Set();
    for (const piece of state.pieces) {
      if (!piece || !Object.hasOwn(SHAPES, piece.id) || ids.has(piece.id) || typeof piece.inBox !== 'boolean' || ![0, 1, 2, 3].includes(piece.rot) || !Number.isInteger(piece.x) || !Number.isInteger(piece.y)) return false;
      ids.add(piece.id);
    }
    return state.pieces.every(piece => !piece.inBox || fits(state, piece.id, piece.x, piece.y).valid);
  }
  const api = { COLS, ROWS, SHAPES, createState, size, fits, place, rotate, takeOut, solved, validState, clone };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ParcelPuzzle = api;
}(typeof globalThis === 'object' ? globalThis : this));
