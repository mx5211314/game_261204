'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Rules = require('./puzzle-rules.js');
const Hints = require('./hint-engine.js');
const { createPreviewServer } = require('./server.cjs');
const report = { checkedOn: '2026-12-05', checks: [], levels: [], passed: false };
function log(text) { report.checks.push(text); console.log('通过：' + text); }
function follow(state) {
  let next = Rules.clone(state); const steps = [];
  for (let i = 0; i < 55 && !Rules.solved(next); i++) {
    const before = JSON.stringify(next), hint = Hints.suggest(next);
    assert.equal(JSON.stringify(next), before, '提示不得修改玩家状态');
    steps.push(hint);
    const locks = next.pieces.filter(p => p.inBox);
    if (hint.kind === 'place') {
      assert(Rules.fits(next, hint.id, hint.x, hint.y, hint.rot).valid);
      next = Rules.place(next, hint.id, hint.x, hint.y);
    } else if (hint.kind === 'rotate') {
      assert(!next.pieces.find(p => p.id === hint.id).inBox);
      next = Rules.rotate(next, hint.id);
    } else if (hint.kind === 'takeOut') next = Rules.takeOut(next, hint.id);
    else assert.fail('未得到可执行提示：' + JSON.stringify(hint));
    for (const lock of locks) if (hint.kind !== 'takeOut') assert.deepEqual(next.pieces.find(p => p.id === lock.id), lock, '能继续时不得要求重摆已装物品');
    assert(Rules.validState(next));
    assert.notEqual(JSON.stringify(next), before, '每条提示都必须能推进局面');
  }
  assert(Rules.solved(next), '连续使用提示必须能完成关卡');
  assert.equal(Hints.suggest(next).kind, 'complete');
  return { steps: steps.length, moves: next.moves, maxNodes: Math.max(...steps.map(h => h.nodes)), maxMillis: Math.max(...steps.map(h => h.elapsed)) };
}
async function main() {
  for (const id of [1, 2, 3]) report.levels.push({ id, ...follow(Rules.createState(id)) });
  log('三关从开局逐条执行提示均能完成，旋转及固定冰袋合法，计算不修改状态');
  let stuck = Rules.place(Rules.createState(1), 'cake', 1, 1);
  const rescue = Hints.suggest(stuck);
  assert.equal(rescue.kind, 'takeOut'); assert.equal(rescue.id, 'cake'); assert.equal(rescue.releasedIds.length, 1);
  follow(stuck);
  log('中心蛋糕封死空间时只建议先拿出这一件，后续可完成');
  for (const id of [1, 2, 3]) {
    const base = Rules.createState(id);
    for (const piece of base.pieces.slice(0, 4)) for (let rot = 0; rot < 2; rot++) {
      const variant = Rules.clone(base); variant.pieces.find(p => p.id === piece.id).rot = rot;
      let sampled = 0;
      for (let y = 0; y < Rules.getLevel(id).rows && sampled < 3; y++) for (let x = 0; x < Rules.getLevel(id).cols && sampled < 3; x++) {
        const placed = Rules.place(variant, piece.id, x, y);
        if (placed !== variant) { follow(placed); sampled++; }
      }
    }
  }
  log('72组部分摆放及两种朝向的局面可通过提示完成');
  assert.equal(Hints.suggest(Rules.createState(2), { maxNodes: 0 }).kind, 'busy');
  assert.equal(Hints.suggest({}).kind, 'invalid');
  log('搜索受节点上限约束；无效状态不生成落点');
  for (const lan of [false, true]) {
    const server = createPreviewServer({ lan });
    try {
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      const base = 'http://127.0.0.1:' + server.address().port;
      const info = await (await fetch(base + '/__preview/info')).json();
      assert.equal(info.lan, lan); if (!lan) assert.deepEqual(info.links, []);
      for (const route of ['/game.html', '/phone.html', '/hint-engine.js', '/hint-worker.js', '/assets/cake.svg', '/vendor/pile3d.bundle.js']) assert.equal((await fetch(base + route)).status, 200);
      for (const route of ['/.git/config', '/node_modules/three/package.json', '/server.cjs', '/src/pile3d.js', ...(lan ? ['/approval-record.json', '/package-lock.json'] : [])]) assert.equal((await fetch(base + route)).status, 404);
      assert.equal((await fetch(base + '/game.html', { method: 'POST' })).status, 405);
      if (lan && info.links.length) {
        const qr = await fetch(base + '/__preview/qr.svg?index=0'); assert.equal(qr.status, 200); assert((await qr.text()).includes('<svg'));
        assert(info.links.every(entry => !entry.url.includes('127.0.0.1') && !entry.url.includes('169.254.')));
      }
      assert.equal((await fetch(base + '/__preview/qr.svg?index=999')).status, 404);
    } finally { await new Promise(resolve => server.close(resolve)); }
  }
  log('本机与局域网模式、离线二维码、游戏资源与只读路径检查通过');
  report.passed = true;
}
main().catch(error => { report.failure = error.stack; console.error(error); process.exitCode = 1; }).finally(() => fs.writeFileSync('assistance-results.json', JSON.stringify(report, null, 2) + '\n'));
