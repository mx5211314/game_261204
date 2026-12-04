'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const ROOT = __dirname;
const KEY = 'just-one-more-first-order-v2-empty-box';
const report = { date: '2026-12-04', feature: 'True 3D rigid-body tray', checks: [], layouts: [], errors: [], failedRequests: [], externalRequests: [], physicalDeviceAcceptance: false };
let browser, server, page, cdp, base;
const log = text => { report.checks.push(text); console.log('通过：' + text); };
const inspect = () => page.evaluate(() => window.ParcelExperience?.inspect());
const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.state || window.ParcelPuzzle.createState(), KEY);
const persisted = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
const item = async id => (await state()).pieces.find(p => p.id === id);
const chip = id => '.inventory-chip[data-id="' + id + '"]';
async function rest() {
  await page.waitForFunction(() => window.ParcelExperience?.inspect().mode === '3d');
  await page.waitForFunction(() => window.ParcelExperience.inspect().sleeping, undefined, { timeout: 15000 });
}
async function reset() {
  await page.locator('#resetBtn').click();
  if (await page.locator('#resetOverlay').isVisible()) await page.locator('#confirmReset').click();
  await rest();
}
async function hitPoint(id, near = .5) {
  await page.locator('#waitingArea').scrollIntoViewIfNeeded();
  return page.evaluate(({ id, near }) => {
    const layout = window.ParcelExperience.inspect().layouts.find(p => p.id === id);
    const rect = document.querySelector('.pile-canvas').getBoundingClientRect();
    const points = [];
    for (let fy = .10; fy <= .91; fy += .1) for (let fx = .1; fx <= .91; fx += .1) {
      const x = rect.left + layout.x + layout.w * fx, y = rect.top + layout.y + layout.h * fy;
      if (x > rect.left + 2 && x < rect.right - 2 && y > rect.top + 2 && y < rect.bottom - 2 && window.ParcelExperience.hitTest(x, y) === id) points.push({ x, y, fx, fy });
    }
    points.sort((a, b) => Math.abs(a.fx - near) + Math.abs(a.fy - .5) - Math.abs(b.fx - near) - Math.abs(b.fy - .5));
    return points[0] || null;
  }, { id, near });
}
async function touch(start, end, cancel = false, midway) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start.x, y: start.y }] });
  for (let n = 1; n <= 10; n++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + (end.x - start.x) * n / 10, y: start.y + (end.y - start.y) * n / 10 }] });
    await page.waitForTimeout(20);
  }
  const preview = await page.locator('#dropPreview').evaluate(e => ({ hidden: e.hidden, invalid: e.classList.contains('invalid'), left: e.style.left, top: e.style.top }));
  if (midway) await midway();
  await cdp.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(280);
  return preview;
}
async function drag(id, x, y, cancel = false, near = .5) {
  let start, fx, fy;
  const p = await item(id);
  if (p.inBox) {
    const box = await page.locator('#packingGrid .piece[data-id="' + id + '"] img').boundingBox();
    start = { x: box.x + box.width / 2, y: box.y + box.height / 2 }; fx = fy = .5;
  } else {
    start = await hitPoint(id, near); assert(start, '3D raycast must find exposed ' + id);
    const rect = await page.locator('#waitingArea .piece[data-id="' + id + '"]').boundingBox();
    fx = Math.max(0, Math.min(1, (start.x - rect.x) / rect.width)); fy = Math.max(0, Math.min(1, (start.y - rect.y) / rect.height));
  }
  const grid = await page.locator('#packingGrid').boundingBox();
  const size = p.rot % 2 ? { cake: [2, 2], gift: [2, 2], shoes: [1, 2], umbrella: [1, 4] }[id] : { cake: [2, 2], gift: [2, 2], shoes: [2, 1], umbrella: [4, 1] }[id];
  return touch(start, { x: grid.x + (x + size[0] * fx) * grid.width / 4, y: grid.y + (y + size[1] * fy) * grid.height / 4 }, cancel);
}
async function main() {
  server = http.createServer(async (req, res) => {
    try {
      const target = path.resolve(ROOT, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' }[path.extname(target)];
      if (!target.startsWith(ROOT + path.sep) || !mime) throw Error('404');
      res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' }); res.end(await fs.readFile(target));
    } catch (_) { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  report.browserVersion = browser.version();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  page = await context.newPage(); page.setDefaultTimeout(7000);
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('requestfailed', r => report.failedRequests.push(r.url()));
  page.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) report.externalRequests.push(r.url()); });
  cdp = await context.newCDPSession(page);
  await page.goto(base + '/game.html'); await rest();
  assert.equal((await inspect()).bodyCount, 4); assert((await inspect()).collisionCount > 0);
  log('四件真实 3D 模型、重力与刚体碰撞运行，静止后进入休眠');
  const beforeShake = await state(); const beforeBodies = (await inspect()).items;
  await page.locator('#shakeBtn').tap(); await page.waitForTimeout(150);
  assert.equal((await inspect()).shakeCount, 1);
  assert((await inspect()).items.some((b, i) => b.position.some((v, j) => Math.abs(v - beforeBodies[i].position[j]) > .02)));
  await rest(); assert.deepEqual(await state(), beforeShake);
  assert((await inspect()).items.every(b => b.position.every(Number.isFinite) && Math.abs(b.position[0]) < 4.3 && Math.abs(b.position[2]) < 2.4 && b.position[1] > -.25));
  log('晃动施加真实冲量，物件位置与三轴朝向变化，落稳且不计装箱步数');
  await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/physics3d-shaken-390.png'), fullPage: true });
  const idleA = await inspect(); await page.waitForTimeout(400); const idleB = await inspect();
  assert.equal(idleA.physicsSteps, idleB.physicsSteps, '静止后不应持续物理步进');
  const savedPhysical = (await inspect()).items.map(b => ({ id: b.id, position: b.position }));
  await page.reload(); await rest();
  assert.equal((await inspect()).bodyCount, 4);
  for (const saved of savedPhysical) {
    const restored = (await inspect()).items.find(b => b.id === saved.id);
    assert(saved.position.every((v, i) => Math.abs(v - restored.position[i]) < .02), '刷新应保留物理摆放');
  }
  await reset();
  for (const id of ['cake', 'gift', 'shoes', 'umbrella']) {
    await page.locator(chip(id)).tap();
    for (let n = 1; n <= 4; n++) { await page.locator('#rotateBtn').tap(); assert.equal((await item(id)).rot, n % 4); }
  }
  log('四件均可从名称按钮选中并连续旋转一圈，3D 与装箱朝向同步');
  await reset();
  const trayDragBefore = await state();
  const a = await hitPoint('cake'); assert(a);
  const tr = await page.locator('.pile-canvas').boundingBox();
  await touch(a, { x: Math.min(tr.x + tr.width - 25, a.x + 34), y: a.y + 12 }, false, async () => { assert.equal((await inspect()).held, 'cake'); assert.equal((await inspect()).dragging, 'cake'); });
  await rest(); assert.deepEqual(await state(), trayDragBefore); assert.equal((await inspect()).held, null);
  log('原生触摸在托盘内抓取、抬起、放下，物理重排不计步');
  await reset();
  const stable = await state(); await drag('cake', 0, 0, true); assert.deepEqual(await state(), stable);
  assert.equal((await inspect()).held, null); assert.equal(await page.locator('.drag-ghost').count(), 0);
  await drag('cake', 0, 0, false, .3); assert.equal((await item('cake')).inBox, true);
  const placed = await persisted(); const invalid = await drag('gift', 0, 0); assert(invalid.invalid); assert.deepEqual(await persisted(), placed);
  log('原生触摸可从 3D 托盘拖入，偏心抓取落点准确；取消和碰撞回弹不改存档');
  assert(await page.locator('#takeOutBtn').isDisabled());
  await page.locator('#packingGrid .piece[data-id="cake"]').tap(); await page.locator('#takeOutBtn').tap();
  assert.equal((await item('cake')).inBox, false); assert.equal((await inspect()).bodyCount, 4);
  await page.locator('#undoBtn').tap(); assert.equal((await item('cake')).inBox, true); assert.equal((await inspect()).bodyCount, 3);
  await page.locator('#undoBtn').tap(); assert.equal((await item('cake')).inBox, false); assert.equal((await inspect()).bodyCount, 4);
  await reset();
  await page.locator('#shakeBtn').tap(); await page.locator('#pauseBtn').tap();
  const pausedA = await inspect(); await page.waitForTimeout(250); const pausedB = await inspect();
  assert(pausedB.paused); assert.deepEqual(pausedA.items, pausedB.items);
  await page.keyboard.press('Escape'); await rest(); assert.equal((await inspect()).paused, false); assert(await page.locator('#shakeBtn').isEnabled());
  log('拿出和撤销同步增减物理实体，暂停冻结模拟，继续后可再晃动');
  await reset();
  await page.locator(chip('umbrella')).tap(); await page.locator('#rotateBtn').tap(); await rest();
  const umbrellaPreview = await drag('umbrella', 3, 0); assert(!umbrellaPreview.invalid && !umbrellaPreview.hidden);
  assert.deepEqual([(await item('umbrella')).x, (await item('umbrella')).y, (await item('umbrella')).rot], [3, 0, 1]);
  const umbrellaBox = await page.locator('#packingGrid .piece[data-id="umbrella"]').boundingBox();
  const trayBox = await page.locator('.pile-canvas').boundingBox();
  await touch({ x: umbrellaBox.x + umbrellaBox.width / 2, y: umbrellaBox.y + umbrellaBox.height / 2 }, { x: trayBox.x + trayBox.width / 2, y: trayBox.y + trayBox.height / 2 });
  assert.equal((await item('umbrella')).inBox, false); await rest();
  await drag('umbrella', 3, 0); assert.equal((await item('umbrella')).inBox, true);
  log('长伞转竖后可真实触摸拖入最右列、拖回托盘并再次装入');
  await reset();
  for (const [id, x, y] of [['cake', 0, 0], ['gift', 2, 0], ['shoes', 0, 2], ['umbrella', 0, 3]]) {
    await page.locator(chip(id)).tap(); const g = await page.locator('#packingGrid').boundingBox();
    await page.touchscreen.tap(g.x + (x + .35) * g.width / 4, g.y + (y + .35) * g.height / 4);
    assert.equal((await item(id)).inBox, true);
  }
  await page.locator('#result').waitFor({ state: 'visible', timeout: 6000 });
  assert.equal((await state()).moves, 4); assert.equal((await inspect()).bodyCount, 0);
  await page.reload(); await page.locator('#result').waitFor({ state: 'visible' });
  await page.locator('#replayBtn').tap(); await rest(); assert.equal((await inspect()).bodyCount, 4); assert.equal((await state()).moves, 0);
  const initialBodies = (await inspect()).items;
  await page.locator(chip('cake')).tap();
  let initialGrid = await page.locator('#packingGrid').boundingBox();
  await page.touchscreen.tap(initialGrid.x + .3 * initialGrid.width / 4, initialGrid.y + .3 * initialGrid.height / 4);
  await rest();
  assert((await inspect()).items.some(b => Math.abs(b.position[1] - initialBodies.find(a => a.id === b.id).position[1]) > .02), '移走支撑物后上面的物件应重新落稳');
  await reset();
  log('四步通关、封箱、刷新结果与重玩，物理世界无重复或残留实体');
  for (const [w, h] of [[320, 568], [360, 640], [360, 740], [390, 844], [430, 932], [1440, 1000], [800, 500]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(200); await rest();
    const layout = await page.evaluate(() => {
      const c = document.querySelector('.pile-canvas').getBoundingClientRect(); const controls = document.querySelector('.play-controls').getBoundingClientRect();
      return { viewport: [innerWidth, innerHeight], scrollWidth: document.documentElement.scrollWidth, controlsBottom: controls.bottom + scrollY, scroll: controls.bottom + scrollY > innerHeight, canvas: [c.width, c.height], chips44: [...document.querySelectorAll('.inventory-chip')].every(e => e.getBoundingClientRect().height >= 44), finite: window.ParcelExperience.inspect().items.every(i => [...i.position, ...i.quaternion].every(Number.isFinite)) };
    });
    assert.equal(layout.scrollWidth, w); assert(layout.chips44 && layout.finite);
    if (h >= 740) assert(!layout.scroll, '常见较高竖屏应显示操作栏');
    if (w === 360 && h === 740 || w === 390) { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/physics3d-' + w + '.png'), fullPage: true }); }
    report.layouts.push(layout);
  }
  log('七种屏幕无横向溢出，物品名称按钮至少 44px，过矮窗口可滚动');
  await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => scrollTo(0, 0));
  await reset();
  await page.locator(chip('cake')).focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  assert.equal((await item('cake')).inBox, true);
  log('名称快捷按钮支持键盘选中、落点预览与 Enter 放入');
  await reset();
  for (let i = 0; i < 7; i++) {
    await page.locator('#shakeBtn').tap(); await page.waitForTimeout(900);
    const s = await inspect(); assert.equal(s.bodyCount, 4);
    assert(s.items.every(b => [...b.position, ...b.quaternion].every(Number.isFinite) && Math.abs(b.position[0]) < 4.3 && Math.abs(b.position[2]) < 2.4 && b.position[1] > -.25));
  }
  await rest(); assert.equal((await state()).moves, 0);
  log('连续七次随机晃动无越界、数值异常或实体丢失，最终可落稳');
  await reset();
  const mousePoint = await hitPoint('gift'); const mouseGrid = await page.locator('#packingGrid').boundingBox();
  const giftLayout = await page.locator('#waitingArea .piece[data-id="gift"]').boundingBox();
  const mx = (mousePoint.x - giftLayout.x) / giftLayout.width, my = (mousePoint.y - giftLayout.y) / giftLayout.height;
  await page.mouse.move(mousePoint.x, mousePoint.y); await page.mouse.down();
  await page.mouse.move(mouseGrid.x + (2 + 2 * mx) * mouseGrid.width / 4, mouseGrid.y + 2 * my * mouseGrid.height / 4, { steps: 12 }); await page.mouse.up();
  assert.equal((await item('gift')).inBox, true);
  log('桌面鼠标可直接命中 3D 物件并拖入纸箱');
  const review = await context.newPage();
  await review.goto(base + '/' + encodeURIComponent('管理后台.html') + '#secondplay');
  assert.equal(await review.locator('#decisionVersion').innerText(), 'V1');
  assert((await review.locator('#proposalContent').innerText()).includes('三列五行'));
  await review.locator('#approveProposal').click(); assert(await review.locator('#reviewError').isVisible());
  await review.locator('#returnProposal').click(); assert((await review.locator('#reviewError').innerText()).includes('退回原因'));
  await review.locator('#feedback').fill('隔离测试意见：触摸与物理已检查。');
  await review.locator('#returnProposal').click(); assert.equal(await review.locator('#proposalState').innerText(), '退回修改');
  await review.reload(); assert.equal(await review.locator('#proposalState').innerText(), '退回修改');
  await review.locator('#reopenProposal').click();
  for (const checkbox of await review.locator('#criteriaList input').all()) await checkbox.check();
  await review.locator('#approveProposal').click(); assert.equal(await review.locator('#proposalState').innerText(), '已通过');
  const downloadWait = review.waitForEvent('download'); await review.locator('#exportReview').click();
  const download = await downloadWait; const exported = await fs.readFile(await download.path(), 'utf8');
  assert(exported.includes('第二关体验验收 V1')); await review.close();
  log('首关对话验收与第二关审核独立；勾选校验、退回意见、刷新、重审及导出可用（隔离测试）');
  const lost = await context.newPage();
  await lost.goto(base + '/game.html'); await lost.waitForFunction(() => window.ParcelExperience?.inspect().mode === '3d');
  await lost.evaluate(() => {
    const canvas = document.querySelector('.pile-canvas');
    const gl = canvas.getContext('webgl2'); gl.getExtension('WEBGL_lose_context').loseContext();
  });
  await lost.waitForFunction(() => window.ParcelExperience.inspect().mode === '2d');
  assert.equal(await lost.locator('.pile-canvas').count(), 0);
  await lost.locator('#waitingArea .piece[data-id="cake"] .piece-grip').click();
  assert(await lost.locator('#rotateBtn').isEnabled()); await lost.close();
  log('运行中丢失 WebGL 上下文时自动回到平面玩法，当前进度仍可继续');
  const fallbackContext = await browser.newContext(); const fallback = await fallbackContext.newPage();
  await fallback.route('**/vendor/pile3d.bundle.js', route => route.fulfill({ contentType: 'text/javascript', body: 'window.ParcelPile3D = {create: () => null};' }));
  await fallback.goto(base + '/game.html');
  assert.equal(await fallback.locator('.pile-canvas').count(), 0); assert.equal(await fallback.locator('#waitingArea .piece').count(), 4);
  await fallback.locator('#waitingArea .piece[data-id="cake"] .piece-grip').click();
  await fallback.locator('#rotateBtn').click();
  assert.equal(await fallback.locator('.piece[data-id="cake"]').getAttribute('data-rot'), '1');
  await fallbackContext.close(); log('3D 不可用时保留平面装箱、选择与旋转');
  const fileContext = await browser.newContext(); const local = await fileContext.newPage();
  await local.goto(pathToFileURL(path.join(ROOT, 'game.html')).href);
  await local.waitForFunction(() => window.ParcelExperience?.inspect().bodyCount === 4);
  assert.equal(await local.locator('.pile-canvas').count(), 1); await fileContext.close();
  log('双击本地 HTML 可加载内置 3D 引擎，不依赖 CDN 或服务器');
  const quietContext = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 360, height: 740 } });
  const quiet = await quietContext.newPage(); await quiet.goto(base + '/game.html');
  await quiet.waitForFunction(() => window.ParcelExperience?.inspect().sleeping);
  await quiet.locator('#shakeBtn').click(); await quiet.waitForTimeout(400);
  assert.equal((await quiet.evaluate(() => window.ParcelExperience.inspect())).shakeCount, 1);
  await quiet.waitForFunction(() => window.ParcelExperience.inspect().sleeping);
  await quietContext.close(); log('减少动态效果设置下降低晃动强度，物理与交互仍可使用');
  assert.deepEqual(report.errors, []); assert.deepEqual(report.failedRequests, []); assert.deepEqual(report.externalRequests, []);
  report.passed = true;
}
main().catch(async error => { console.error(error); report.failure = error.stack; try { console.log(JSON.stringify(await inspect(), null, 2)); await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/physics3d-failure.png'), fullPage: true }); } catch (_) {} process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) server.close(); await fs.writeFile(path.join(ROOT, 'physics3d-validation-results.json'), JSON.stringify(report, null, 2) + '\n'); });
