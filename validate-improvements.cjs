'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Rules = require('./puzzle-rules.js');
const Hints = require('./hint-engine.js');
const Layout = require('./tray-layout.js');
const Storage = require('./parcel-storage.js');
const Records = require('./play-records.js');
const report = { checkedOn: new Date().toISOString(), levels: [], checks: [], samples: 0, trayLayouts: 0, passed: false };
const log = text => { report.checks.push(text); console.log('通过：' + text); };
function follow(start) {
  let state = Rules.clone(start), rotations = 0, removals = 0;
  for (let i = 0; i < 75 && !Rules.solved(state); i++) {
    const before = Rules.clone(state), hint = Hints.suggest(state);
    assert.deepEqual(state, before);
    if (hint.kind === 'rotate') { assert(!state.pieces.find(p => p.id === hint.id).inBox); state = Rules.rotate(state, hint.id); rotations++; }
    else if (hint.kind === 'place') { assert(Rules.fits(state, hint.id, hint.x, hint.y).valid); state = Rules.place(state, hint.id, hint.x, hint.y); }
    else if (hint.kind === 'takeOut') { state = Rules.takeOut(state, hint.id); removals++; }
    else assert.fail(JSON.stringify(hint));
    assert(Rules.validState(state)); assert.notDeepEqual(state, before);
  }
  assert(Rules.solved(state), '提示必须能走完');
  return { state, rotations, removals };
}
try {
  assert.deepEqual(Rules.LEVELS.map(l => l.id), [1,2,3,4,5,6,7,8,9,10]);
  for (const level of Rules.LEVELS) {
    const start = Rules.createState(level.id), done = follow(start);
    assert(start.pieces.length <= 10); assert.equal(new Set(start.pieces.map(p => p.id)).size, start.pieces.length);
    const area = start.pieces.reduce((n, p) => n + Rules.cells(p).length, 0);
    assert(area + (level.fixed || []).reduce((n, p) => n + p.cells.length, 0) <= level.cols * level.rows);
    assert.equal(done.removals, 0, '开局提示不得来回拿出');
    if (level.id === 2 || level.id === 3) assert.equal(done.state.moves, 8);
    for (const fixed of level.fixed || []) {
      assert.equal(Rules.rotate(start, fixed.id), start); assert.equal(Rules.takeOut(start, fixed.id), start);
      const small = start.pieces.find(p => Rules.cells(p).length === 1);
      if (small) assert(Rules.fits(start, small.id, fixed.x, fixed.y).conflicts.includes('fixed:' + fixed.id));
      assert(fs.existsSync('assets/' + fixed.id + '.svg'));
    }
    for (const p of start.pieces) assert(fs.existsSync('assets/' + p.type + '.svg'));
    report.levels.push({ id: level.id, title: level.title, pieces: start.pieces.length, area, moves: done.state.moves, rotations: done.rotations });
    for (const piece of start.pieces.slice(0, 3)) for (const rot of [0, 1]) {
      const variant = Rules.clone(start); variant.pieces.find(p => p.id === piece.id).rot = rot;
      let sampled = 0;
      for (let y = 0; y < level.rows && sampled < 2; y++) for (let x = 0; x < level.cols && sampled < 2; x++) {
        const placed = Rules.place(variant, piece.id, x, y); if (placed !== variant) { follow(placed); sampled++; report.samples++; }
      }
    }
  }
  log('十关均可逐条按提示完成；第二、三关各8步，120组部分摆放可继续，固定占位与素材齐备');
  let seed = 157; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const level of Rules.LEVELS) for (let i = 0; i < 400; i++) {
    const width = [284,324,342,382][i % 4], measure = Layout.measure(width), unit = Math.min(44, (measure.height - 24) / 4, (width - 24) / 6);
    const pieces = Rules.createState(level.id).pieces.map(p => ({ ...p, rot: i < 4 ? i : Math.floor(random() * 4) }));
    const slots = Layout.arrange(pieces.map(p => { const s = Rules.size(p); return { id: p.id, w: Math.max(44, s.w * unit), h: Math.max(44, s.h * unit) }; }), width, measure.height, { padding: 10, gap: 4, reverse: !!(i % 2) });
    for (const slot of slots) { assert(slot.layer < 2); assert(slot.w >= 44 && slot.h >= 44); assert(slot.x >= 0 && slot.y >= 0 && slot.x + slot.w <= width && slot.y + slot.h <= measure.height); }
    report.trayLayouts++;
  }
  log('4000组平面托盘混合朝向在固定两层内，物品点击区域不小于44px');
  const values = new Map(), store = Storage.createStore({ getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) });
  let time = 10000; const now = () => time; let records = Records.create({ store, now });
  const initial = Rules.createState(1), done = follow(initial).state;
  records.begin(initial); time += 1200; records.action(Rules.place(initial, 'cake', 0, 0), 'place');
  records.action(initial, 'hint'); records.action(initial, 'undo'); records.pause(); time += 20000; records.resume(); time += 1000;
  const first = records.finish(done); assert(first.newBest && first.first); assert.equal(records.best(1).moves, 4);
  const attempt = records.snapshot().attempts[0]; assert.equal(attempt.activeMs, 2200); assert.equal(attempt.firstPlaceMs, 1200); assert.equal(attempt.hints, 1); assert.equal(attempt.undos, 1);
  assert.equal(records.finish(done).newBest, false);
  records.begin(initial); records.finish({ ...done, moves: 9 }); assert.equal(records.best(1).moves, 4);
  records = Records.create({ store, now }); assert.equal(records.best(1).moves, 4);
  records.begin(Rules.createState(2)); records.pause('switched');
  records = Records.create({ store, now }); records.begin(Rules.createState(2)); assert.equal(records.snapshot().attempts.filter(a => a.levelId === 2).length, 1);
  assert(records.csv().startsWith('\ufeff')); assert(records.csv().includes('首次放入秒数'));
  for (let i = 0; i < 210; i++) { records.pause('restarted'); records.begin(initial); time++; }
  assert.equal(records.snapshot().attempts.length, 200); assert.equal(records.best(1).moves, 4);
  store.saveOrder(1, { state: initial, history: [], trayPose: 0 }); records.clear(initial);
  assert.equal(records.best(1), null); assert.equal(records.snapshot().attempts.length, 1); assert.deepEqual(store.loadOrder(1).state, initial);
  const broken = Records.create({ store: { readJson() { throw Error('blocked'); }, writeJson() { throw Error('blocked'); } }, now });
  broken.begin(initial); broken.finish(done); assert.equal(broken.best(1).moves, 4); assert.equal(broken.snapshot().storageOk, false); assert(broken.csv().includes('已完成'));
  log('个人最好成绩刷新保留且较差成绩不覆盖；重复通关不重复计数，暂停不计时，记录可续接、限量、导出和独立清除，禁用存储仍可用');
  report.passed = true;
} catch (error) { report.failure = error.stack; console.error(error); process.exitCode = 1; }
finally { fs.writeFileSync('improvements-results.json', JSON.stringify(report, null, 2) + '\n'); }
