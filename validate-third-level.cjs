'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Rules = require('./puzzle-rules.js');
const Layout = require('./tray-layout.js');
const proposal = require('./proposals/level3.js');
const rules = Rules;
const start = rules.createState(3);
assert(Rules.LEVELS.length >= 3);
assert.equal(new Set(Rules.LEVELS.map(level => level.id)).size, Rules.LEVELS.length);
const proposalRules = Rules.createRules(proposal);
assert.equal(proposalRules.LEVELS.length, Rules.LEVELS.length, '方案覆盖同编号关卡，不应重复订单');
assert.deepEqual(rules.getLevel(3), proposalRules.getLevel(3), '正式关卡必须与已批准的V1方案一致');
assert.deepEqual(rules.CATALOG.lamp, proposalRules.CATALOG.lamp);
assert.deepEqual(rules.CATALOG.thermos, proposalRules.CATALOG.thermos);
assert.equal(start.pieces.length, 7);
assert.equal(start.pieces.reduce((sum, piece) => sum + rules.cells(piece).length, 0), 19);
assert.equal(rules.fits(start, 'camera', 1, 1).valid, false);
assert.deepEqual(rules.fits(start, 'camera', 1, 1).conflicts, ['fixed:icepack']);
assert.equal(rules.takeOut(start, 'icepack'), start);
assert.equal(rules.rotate(start, 'icepack'), start);
assert.equal(rules.place(start, 'icepack', 0, 0), start);
for (const piece of start.pieces) {
  let rotated = start;
  for (let i = 1; i <= 4; i++) {
    rotated = rules.rotate(rotated, piece.id);
    assert.equal(rotated.pieces.find(item => item.id === piece.id).rot, i % 4);
    assert(rules.validState(rotated));
  }
}
const overlapFixed = rules.clone(start);
Object.assign(overlapFixed.pieces.find(piece => piece.id === 'camera'), { inBox: true, x: 1, y: 1 });
assert.equal(rules.validState(overlapFixed), false, '损坏存档不能占用固定冰袋');
let verifiedPackingOrders = 0;
function verifyOrders(state, rest) {
  if (!rest.length) { assert(rules.solved(state)); assert.equal(state.moves, 8); verifiedPackingOrders++; return; }
  for (let i = 0; i < rest.length; i++) {
    const step = rest[i];
    let next = state;
    for (let turn = 0; turn < step.rot; turn++) next = rules.rotate(next, step.id);
    next = rules.place(next, step.id, step.x, step.y);
    assert.notEqual(next, state);
    assert(rules.validState(next));
    verifyOrders(next, rest.filter((_, j) => j !== i));
  }
}
verifyOrders(start, proposal.solution);
let unrotatedStates = 0;
function searchUnrotated(state) {
  unrotatedStates++;
  if (rules.solved(state)) return true;
  let candidates = null;
  for (const piece of state.pieces.filter(piece => !piece.inBox)) {
    const positions = [];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) {
      const next = rules.place(state, piece.id, x, y);
      if (next !== state) positions.push(next);
    }
    if (!candidates || positions.length < candidates.length) candidates = positions;
  }
  return candidates.some(searchUnrotated);
}
assert.equal(searchUnrotated(start), false);
for (let turn = 0; turn < 4; turn++) {
  const lamp = { ...start.pieces.find(piece => piece.id === 'lamp'), rot: turn, inBox: true, x: 2, y: 0 };
  const state = rules.clone(start);
  Object.assign(state.pieces.find(piece => piece.id === 'lamp'), lamp);
  const used = new Set(rules.cells(lamp).map(([x, y]) => x + ',' + y));
  const size = rules.size(lamp);
  for (let y = 0; y < size.h; y++) for (let x = 0; x < size.w; x++) {
    assert.equal(rules.fits(state, 'camera', x + 2, y).valid, !used.has(x + ',' + y), 'T形灯缺口必须可拼入物件');
  }
}
const layouts = [];
for (const width of [284, 324, 342, 382]) for (let rot = 0; rot < 4; rot++) {
  const { height } = Layout.measure(width);
  const unit = Math.min(44, (height - 24) / 4, (width - 24) / 6);
  const slots = Layout.arrange(start.pieces.map(piece => { const { w, h } = rules.size({ ...piece, rot }); return { id: piece.id, w: Math.max(44, w * unit), h: Math.max(44, h * unit) }; }), width, height);
  assert(slots.every(slot => slot.layer < 2 && slot.x >= 0 && slot.y >= 0 && slot.x + slot.w <= width + .01 && slot.y + slot.h <= height + .01));
  layouts.push({ width, height, rot, layers: Math.max(...slots.map(slot => slot.layer)) + 1 });
}
const result = { checkedOn: '2026-12-04', status: 'playable-pending-user-acceptance', passed: true, formalPlayableLevels: Rules.LEVELS.length, level: { id: 3, title: '出门露营', board: [5, 4], movable: 7, movableCells: 19, fixedCells: 1, newItems: ['thermos', 'lamp'] }, approvedProposalMatched: true, verifiedPackingOrders, unrotatedStates, unrotatedSolvable: false, minimumMoves: 8, solution: proposal.solution, fixedObstructionChecks: true, tShapeHoleChecks: true, trayLayoutChecks: layouts, evidence: 'third-level-browser-results.json', physicalDeviceAcceptance: false };
fs.writeFileSync('third-level-rules-results.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ passed: true, verifiedPackingOrders, unrotatedStates, minimumMoves: 8, trayLayoutChecks: layouts.length }));
