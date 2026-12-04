'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const rules = require('./puzzle-rules.js');
const start = rules.createState(2);
assert(rules.validState(start));
assert.deepEqual([rules.board(start).cols, rules.board(start).rows], [5, 4]);
assert.equal(start.pieces.length, 7);
assert.equal(start.pieces.reduce((sum, p) => sum + rules.cells(p).length, 0), 20);
assert.deepEqual(start.pieces.slice(4).map(p => p.type), ['books', 'camera', 'blocks']);
assert.equal(rules.solved(start), false);
assert.equal(rules.validState({ ...start, pieces: start.pieces.slice(0, 4) }), false);
assert.equal(rules.validState({ ...start, levelId: 99 }), false);
assert.throws(() => rules.createState(99), RangeError);

// L积木可以接纳缺口里的相机，边框相交不等于实体相撞。
for (let rot = 0; rot < 4; rot++) {
  let state = rules.clone(start); state.pieces.find(p => p.id === 'blocks').rot = rot;
  state = rules.place(state, 'blocks', 0, 0);
  const cells = new Set(rules.cells(state.pieces.find(p => p.id === 'blocks')).map(cell => cell.join(',')));
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) assert.equal(rules.fits(state, 'camera', x, y).valid, !cells.has([x, y].join(',')));
  assert(rules.outline(state.pieces.find(p => p.id === 'blocks')).startsWith('polygon('));
}
for (const piece of start.pieces) {
  let state = start;
  for (let turn = 1; turn <= 4; turn++) {
    state = rules.rotate(state, piece.id); assert(rules.validState(state));
    assert.equal(state.pieces.find(p => p.id === piece.id).rot, turn % 4);
    assert.equal(new Set(rules.cells(state.pieces.find(p => p.id === piece.id)).map(c => c.join(','))).size, rules.cells(piece).length);
  }
  assert.equal(state.moves, 4);
}
const rotated = rules.rotate(start, 'books');
const solution = [
  ['cake', 0, 0], ['gift', 2, 0], ['umbrella', 1, 2],
  ['blocks', 0, 2], ['shoes', 2, 3], ['books', 4, 0], ['camera', 4, 3]
];
function* permutations(items) {
  if (!items.length) { yield []; return; }
  for (let i = 0; i < items.length; i++) for (const rest of permutations(items.filter((_, n) => n !== i))) yield [items[i], ...rest];
}
let verified = 0;
for (const order of permutations(solution)) {
  let state = rotated;
  for (const [id, x, y] of order) { state = rules.place(state, id, x, y); assert(rules.validState(state)); }
  assert(rules.solved(state)); assert.equal(state.moves, 8); verified++;
}
// 在完全不旋转的所有合法落点中搜索，确认至少需要一次旋转。
let unrotatedStates = 0;
function searchUnrotated(state) {
  unrotatedStates++;
  if (rules.solved(state)) return true;
  const p = state.pieces.filter(piece => !piece.inBox).sort((a, b) => rules.cells(b).length - rules.cells(a).length)[0];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) {
    const next = rules.place(state, p.id, x, y);
    if (next !== state && searchUnrotated(next)) return true;
  }
  return false;
}
assert.equal(searchUnrotated(start), false);
let state = rules.place(start, 'cake', 0, 0);
assert.equal(rules.place(state, 'gift', 1, 1), state);
assert.equal(rules.place(state, 'books', 4, 3), state);
assert.equal(rules.place(state, 'camera', -1, 0), state);
assert.equal(rules.place(state, 'blocks', 4, 2), state);
const legacy = rules.createState(1); delete legacy.levelId;
legacy.pieces.forEach(p => { delete p.type; });
assert(rules.validState(legacy)); assert.equal(rules.board(legacy).cols, 4);
assert.equal(rules.createState().pieces.length, 4);
const result = { date: '2026-12-04', passed: true, levelId: 2, revision: 2, board: [5, 4], itemCount: 7, newItems: ['books', 'camera', 'blocks'], occupiedCells: 20, initialPacked: 0, minimumMoves: 8, unrotatedStates, verifiedPackingOrders: verified, solution, irregularHoleChecks: 16, legacyFirstLevelSave: true };
fs.writeFileSync('second-level-rules-results.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
