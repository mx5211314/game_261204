'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const rules = require('./puzzle-rules.js');
const start = rules.createState(2);
assert(rules.validState(start));
assert.deepEqual([rules.board(start).cols, rules.board(start).rows], [3, 5]);
assert.equal(rules.solved(start), false);
assert.throws(() => rules.createState(99), RangeError);
assert.equal(rules.validState({ ...start, levelId: 99 }), false);
assert.equal(start.pieces.filter(p => p.inBox).length, 0);

// 三格宽的箱子任何位置都容不下横伞，旋转是通关的必要条件。
for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) assert.equal(rules.fits(start, 'umbrella', x, y).valid, false);
for (const piece of start.pieces) {
  let state = start;
  for (let turn = 1; turn <= 4; turn++) {
    state = rules.rotate(state, piece.id);
    assert(rules.validState(state));
    assert.equal(state.pieces.find(p => p.id === piece.id).rot, turn % 4);
  }
  assert.equal(state.moves, 4);
}
const rotated = rules.rotate(start, 'umbrella');
const positions = { umbrella: [0, 0], cake: [1, 0], gift: [1, 2], shoes: [1, 4] };
function permutations(items) { return items.length ? items.flatMap((id, i) => permutations(items.filter((_, j) => i !== j)).map(rest => [id, ...rest])) : [[]]; }
for (const order of permutations(Object.keys(positions))) {
  let state = rotated;
  for (const id of order) { state = rules.place(state, id, ...positions[id]); assert(rules.validState(state)); }
  assert(rules.solved(state)); assert.equal(state.moves, 5);
  assert.equal(rules.rotate(state, 'umbrella'), state);
}
assert.equal(start.moves, 0);
assert.equal(start.pieces.find(p => p.id === 'umbrella').rot, 0);
let collision = rules.place(rotated, 'cake', 1, 0);
assert.equal(rules.place(collision, 'gift', 1, 1), collision);
assert.equal(rules.place(collision, 'shoes', 2, 4), collision);
const umbrella = rules.place(rotated, 'umbrella', 0, 0);
assert.equal(rules.takeOut(umbrella, 'umbrella').pieces.find(p => p.id === 'umbrella').rot, 1);
const legacy = rules.createState(); delete legacy.levelId;
assert(rules.validState(legacy)); assert.equal(rules.board(legacy).cols, 4);
assert.equal(rules.board(rules.createState()).cols, 4);
const result = { date: '2026-12-04', passed: true, levelId: 2, board: [3, 5], initialPacked: 0, minimumMoves: 5, requiredRotation: 'umbrella', verifiedPackingOrders: 24, solution: positions, legacyFirstLevelSave: true };
fs.writeFileSync('second-level-rules-results.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
