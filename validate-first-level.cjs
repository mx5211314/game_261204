'use strict';
const assert = require('node:assert/strict');
const rules = require('./puzzle-rules.js');
const start = rules.createState();
assert.equal(rules.validState(start), true);
assert.equal(rules.solved(start), false);
assert.equal(start.pieces.filter(piece => piece.inBox).length, 0);
assert.equal(rules.place(start, 'cake', -1, 0), start);
assert.equal(rules.place(start, 'umbrella', 1, 0), start);
assert.equal(rules.takeOut(start, 'cake'), start);

// 每件物品都可转满一圈，方形也改变图案朝向，原状态不被改写。
for (const piece of start.pieces) {
  let state = start;
  for (let turn = 1; turn <= 4; turn++) {
    state = rules.rotate(state, piece.id);
    assert.equal(rules.validState(state), true);
    assert.equal(state.pieces.find(item => item.id === piece.id).rot, turn % 4);
    const [w, h] = rules.SHAPES[piece.id];
    assert.deepEqual(rules.size(state.pieces.find(item => item.id === piece.id)), turn % 2 ? { w: h, h: w } : { w, h });
  }
  assert.equal(state.moves, 4);
  assert.equal(start.pieces.find(item => item.id === piece.id).rot, 0);
}
const cakePlaced = rules.place(start, 'cake', 0, 0);
assert.equal(rules.place(cakePlaced, 'gift', 1, 1), cakePlaced);
const cakeTurned = rules.rotate(cakePlaced, 'cake');
assert.deepEqual(rules.size(cakeTurned.pieces.find(piece => piece.id === 'cake')), { w: 2, h: 2 });
assert.equal(cakeTurned.pieces.find(piece => piece.id === 'cake').rot, 1);
assert.equal(rules.validState(cakeTurned), true);
const removed = rules.takeOut(cakeTurned, 'cake');
assert.equal(removed.pieces.find(piece => piece.id === 'cake').inBox, false);
assert.equal(removed.pieces.find(piece => piece.id === 'cake').rot, 1);
assert.equal(cakeTurned.pieces.find(piece => piece.id === 'cake').inBox, true);
assert.equal(rules.validState(removed), true);
let blocked = rules.place(start, 'cake', 0, 0);
blocked = rules.place(blocked, 'gift', 2, 0);
blocked = rules.place(blocked, 'umbrella', 0, 3);
assert.equal(rules.rotate(blocked, 'umbrella'), blocked);
const malformed = rules.clone(start);
malformed.pieces[0].rot = 4;
assert.equal(rules.validState(malformed), false);
malformed.pieces[0].rot = 0;
malformed.pieces[1].id = 'cake';
assert.equal(rules.validState(malformed), false);

// 搜索空箱装入四件的解，不依赖固定装箱顺序。
let statesChecked = 0;
function search(state, path = []) {
  statesChecked++;
  if (rules.solved(state)) return { state, path };
  const piece = state.pieces.find(item => !item.inBox);
  for (let y = 0; y < rules.ROWS; y++) for (let x = 0; x < rules.COLS; x++) {
    const next = rules.place(state, piece.id, x, y);
    if (next === state) continue;
    const result = search(next, [...path, piece.id + ' → ' + x + ',' + y]);
    if (result) return result;
  }
  return null;
}
const solution = search(start);
assert.ok(solution, '空箱开局必须有可复现解法');
assert.equal(solution.state.moves, 4, '四件待装物品至少各放入一次');
const positions = { cake: [0, 0], gift: [2, 0], shoes: [0, 2], umbrella: [0, 3] };
function permutations(items) {
  return items.length ? items.flatMap((item, i) => permutations(items.filter((_, j) => j !== i)).map(rest => [item, ...rest])) : [[]];
}
for (const order of permutations(Object.keys(positions))) {
  let state = start;
  for (const id of order) state = rules.place(state, id, ...positions[id]);
  assert.equal(rules.solved(state), true);
  assert.equal(state.moves, 4);
}
console.log(JSON.stringify({ passed: true, initialPacked: 0, rotatablePieces: 4, fullTurn: 360, minimumPlacements: 4, solution: solution.path, validPackingOrders: 24, statesChecked }, null, 2));
