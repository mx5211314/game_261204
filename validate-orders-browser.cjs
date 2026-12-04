'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const ROOT = __dirname;
const report = { date: '2026-12-04', feature: '第二关七件物品、L形拼合与托盘直接操作', checks: [], layouts: [], exposed: [], errors: [], failedRequests: [], physicalDeviceAcceptance: false };
let browser, server, page, cdp, base;
const inspect = () => page.evaluate(() => window.ParcelExperience.inspect());
const current = async () => (await inspect()).state;
const log = text => { report.checks.push(text); console.log('通过：' + text); };
async function rest() {
  await page.waitForFunction(() => window.ParcelExperience?.inspect().mode === '3d');
  await page.waitForFunction(() => window.ParcelExperience.inspect().sleeping, undefined, { timeout: 15000 });
}
async function reset() {
  await page.locator('#resetBtn').click();
  if (await page.locator('#resetOverlay').isVisible()) await page.locator('#confirmReset').click();
  await rest();
}
async function choose(id) {
  await page.locator('#orderMenuBtn').tap(); await page.locator('.order-option[data-level="' + id + '"]').tap(); await rest();
}
async function hitPoint(id) {
  await page.locator('#waitingArea').scrollIntoViewIfNeeded();
  return page.evaluate(id => {
    const layout = window.ParcelExperience.inspect().layouts.find(p => p.id === id);
    if (!layout) return null;
    const rect = document.querySelector('.pile-canvas').getBoundingClientRect(); const points = [];
    for (let fy = .10; fy <= .91; fy += .1) for (let fx = .10; fx <= .91; fx += .1) {
      const x = rect.left + layout.x + layout.w * fx, y = rect.top + layout.y + layout.h * fy;
      if (x > rect.left + 2 && x < rect.right - 2 && y > rect.top + 2 && y < rect.bottom - 2 && window.ParcelExperience.hitTest(x, y) === id) points.push({ x, y, fx, fy });
    }
    points.sort((a, b) => Math.abs(a.fx - .5) + Math.abs(a.fy - .5) - Math.abs(b.fx - .5) - Math.abs(b.fy - .5));
    return points[0] || null;
  }, id);
}
async function select(id) {
  await rest(); const point = await hitPoint(id); assert(point, '直接拿取必须命中模型：' + id);
  await page.touchscreen.tap(point.x, point.y); assert.equal((await inspect()).selectedId, id);
}
async function drag(id, x, y, cancel = false) {
  await rest(); const config = await inspect(); const p = config.state.pieces.find(p => p.id === id);
  const start = await hitPoint(id); assert(start, '托盘中物品不能依赖名称按钮：' + id);
  const rect = await page.locator('#waitingArea .piece[data-id="' + id + '"]').boundingBox();
  const fx = Math.max(0, Math.min(1, (start.x - rect.x) / rect.width)); const fy = Math.max(0, Math.min(1, (start.y - rect.y) / rect.height));
  const size = await page.evaluate(id => window.ParcelPuzzle.size(window.ParcelExperience.inspect().state.pieces.find(p => p.id === id)), id);
  const grid = await page.locator('#packingGrid').boundingBox();
  const end = { x: grid.x + (x + size.w * fx) * grid.width / config.cols, y: grid.y + (y + size.h * fy) * grid.height / config.rows };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start.x, y: start.y }] });
  for (let n = 1; n <= 10; n++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + (end.x - start.x) * n / 10, y: start.y + (end.y - start.y) * n / 10 }] });
    await page.waitForTimeout(20);
  }
  const preview = await page.locator('#dropPreview').evaluate(e => ({ hidden: e.hidden, invalid: e.classList.contains('invalid'), shape: e.style.clipPath }));
  await cdp.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(280); return preview;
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
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  // 旧第二单通关不能被当成新七件关卡已经完成。
  await context.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('just-one-more-orders-v1', JSON.stringify({ lastLevel: 2, completed: [1, 2] })); sessionStorage.setItem('seeded', 'true'); } });
  page = await context.newPage(); page.setDefaultTimeout(7000);
  page.on('pageerror', e => report.errors.push(e.message)); page.on('requestfailed', r => report.failedRequests.push(r.url()));
  cdp = await context.newCDPSession(page);
  await page.goto(base + '/game.html?level=2'); await rest();
  assert.equal((await inspect()).levelId, 2); assert.equal((await inspect()).bodyCount, 7);
  assert(!(await inspect()).completed.includes(2)); assert((await inspect()).completed.includes(1));
  assert.equal(await page.locator('#targetState').innerText(), '剩余 7 件');
  assert.equal(await page.locator('.piece-inventory,.inventory-chip').count(), 0);
  assert.equal(await page.locator('#orderTitle').innerText(), '周末大打包');
  for (const piece of (await current()).pieces) { await select(piece.id); report.exposed.push(piece.id); }
  assert.deepEqual([(await inspect()).cols, (await inspect()).rows], [5, 4]);
  await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/seven-items-start-390.png'), fullPage: true });
  log('旧第二关记录不误通过新版；七件模型均可直接轻触选中，只显示剩余数量，无物品标签按钮');
  // 取消和重叠回弹不改进度，计数随放入、撤销、拿出变化。
  const before = await current(); await drag('cake', 0, 0, true); assert.deepEqual(await current(), before);
  await drag('cake', 0, 0); assert.equal(await page.locator('#targetState').innerText(), '剩余 6 件');
  const partial = await current(); const invalid = await drag('gift', 0, 0); assert(invalid.invalid && !invalid.hidden); assert.deepEqual(await current(), partial);
  await page.locator('#packingGrid .piece[data-id="cake"]').tap(); await page.locator('#takeOutBtn').tap();
  assert.equal(await page.locator('#targetState').innerText(), '剩余 7 件');
  await page.locator('#undoBtn').tap(); assert.equal(await page.locator('#targetState').innerText(), '剩余 6 件');
  await choose(1); assert.equal((await current()).pieces.length, 4); assert.equal(await page.locator('.piece').count(), 4);
  await drag('cake', 0, 0); const firstPartial = await current();
  await choose(2); assert.deepEqual(await current(), partial); assert.equal(await page.locator('.piece').count(), 7);
  await page.reload(); await rest(); assert.deepEqual(await current(), partial);
  await choose(1); assert.deepEqual(await current(), firstPartial); await choose(2);
  log('原生触摸拖入、取消、重叠回弹、剩余计数、取出与撤销，以及两关切换续玩正确');
  await reset();
  // 真正把相机装进积木缺口，验证轮廓判定和缺口点击不被透明包围框拦截。
  const blockPreview = await drag('blocks', 0, 0); assert(!blockPreview.invalid && blockPreview.shape.startsWith('polygon('));
  await drag('camera', 1, 0); assert((await current()).pieces.find(p => p.id === 'camera').inBox);
  const grid = await page.locator('#packingGrid').boundingBox();
  await page.touchscreen.tap(grid.x + 1.5 * grid.width / 5, grid.y + .5 * grid.height / 4);
  assert.equal((await inspect()).selectedId, 'camera');
  await page.locator('#takeOutBtn').tap(); assert(!(await current()).pieces.find(p => p.id === 'camera').inBox);
  await reset();
  await select('blocks'); await page.locator('#rotateBtn').tap(); await rest();
  assert.equal((await current()).pieces.find(p => p.id === 'blocks').rot, 1);
  await drag('blocks', 0, 0); const rotatedShape = await page.locator('#packingGrid .piece[data-id="blocks"]').evaluate(e => e.style.clipPath); assert(rotatedShape);
  log('L形积木按三格实体判定；相机能补进缺口且可直接拿出，旋转后的轮廓同步');
  await reset();
  await select('books'); await page.locator('#rotateBtn').tap(); await rest();
  for (const [id, x, y] of [['cake', 0, 0], ['gift', 2, 0], ['umbrella', 1, 2], ['blocks', 0, 2], ['shoes', 2, 3], ['books', 4, 0], ['camera', 4, 3]]) {
    const preview = await drag(id, x, y); assert(!preview.hidden && !preview.invalid, '可行解的原生触摸落点：' + id);
    assert((await current()).pieces.find(p => p.id === id).inBox, id);
  }
  await page.locator('#result').waitFor({ state: 'visible', timeout: 6000 });
  assert.equal((await current()).moves, 8); assert.equal((await inspect()).bodyCount, 0);
  assert((await page.locator('#resultText').innerText()).includes('7 件')); assert.equal(await page.locator('#targetState').innerText(), '剩余 0 件');
  assert((await inspect()).completed.includes(2));
  await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/seven-items-completed-390.png'), fullPage: true });
  await page.reload(); await page.locator('#result').waitFor({ state: 'visible' });
  await page.locator('#replayBtn').tap(); await rest(); assert.equal((await current()).moves, 0); assert.equal((await inspect()).bodyCount, 7);
  log('七件物品全程托盘直接触摸拖入，八步填满二十格、封箱、刷新结果与重玩');
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [390, 844], [430, 932], [1440, 1000], [800, 500]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(150); await rest();
    const layout = await page.evaluate(() => {
      const r = document.querySelector('#packingGrid').getBoundingClientRect(), c = document.querySelector('.play-controls').getBoundingClientRect();
      const tray = document.querySelector('.pile-canvas').getBoundingClientRect();
      return { viewport: [innerWidth, innerHeight], scrollWidth: document.documentElement.scrollWidth, grid: [r.width, r.height], squareCells: Math.abs(r.width / 5 - r.height / 4) < .7, unit: r.width / 5, controlsBottom: c.bottom + scrollY, noChips: !document.querySelector('.inventory-chip,.piece-inventory'), buttons44: [...document.querySelectorAll('.play-controls button')].every(e => e.getBoundingClientRect().height >= 44), tray: [tray.width, tray.height] };
    });
    assert.equal(layout.scrollWidth, width); assert(layout.squareCells && layout.unit >= 43.9 && layout.noChips && layout.buttons44, JSON.stringify(layout));
    if (height >= 740) assert(layout.controlsBottom <= height + 1, JSON.stringify(layout));
    for (const p of (await current()).pieces) assert(await hitPoint(p.id), '窗口内模型应可直接拿取：' + width + ' ' + p.id);
    report.layouts.push(layout);
    if (width === 360 || width === 390) await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/seven-items-' + width + 'x' + height + '.png'), fullPage: true });
  }
  log('七种尺寸：正方格、按钮至少44px、无横向溢出，七件物品开局均有直接拾取位置');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#pauseBtn').tap(); await page.locator('#hintBtn').tap(); assert((await page.locator('#feedback').innerText()).includes('L形'));
  await page.locator('#waitingArea .piece[data-id="camera"]').focus(); await page.keyboard.press('Enter');
  for (let n = 0; n < 7; n++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter'); assert.equal((await current()).pieces.find(p => p.id === 'camera').x, 4);
  await page.keyboard.press('z'); assert.equal((await current()).moves, 0);
  log('第二关专属提示和模型键盘操作保留，五列边界与撤销正确');
  for (let i = 0; i < 4; i++) {
    await page.locator('#shakeBtn').tap(); await page.waitForTimeout(900);
    const info = await inspect(); assert.equal(info.bodyCount, 7);
    assert(info.items.every(p => [...p.position, ...p.quaternion].every(Number.isFinite) && Math.abs(p.position[0]) < 4.3 && Math.abs(p.position[2]) < 2.4 && p.position[1] > -.25));
  }
  await rest(); assert.equal((await current()).moves, 0);
  const idle = (await inspect()).physicsSteps; await page.waitForTimeout(300); assert.equal((await inspect()).physicsSteps, idle);
  log('七件物品连续晃动无越界、丢失或数值异常，静止后停止运算');
  await choose(1); await reset();
  for (const [id, x, y] of [['cake', 0, 0], ['gift', 2, 0], ['shoes', 0, 2], ['umbrella', 0, 3]]) await drag(id, x, y);
  await page.locator('#result').waitFor({ state: 'visible', timeout: 6000 });
  await page.locator('#nextBtn').tap(); await rest(); assert.equal((await current()).pieces.length, 7);
  log('第一单四步通关后接新第二单，新增三件模型且两关通关记录独立');
  const local = await context.newPage(); await local.goto(pathToFileURL(path.join(ROOT, 'game.html')).href + '?level=2');
  await local.waitForFunction(() => window.ParcelExperience?.inspect().bodyCount === 7); await local.close();
  const fallbackContext = await browser.newContext(); const fallback = await fallbackContext.newPage();
  await fallback.route('**/vendor/pile3d.bundle.js', route => route.fulfill({ contentType: 'text/javascript', body: 'window.ParcelPile3D={create:()=>null};' }));
  await fallback.goto(base + '/game.html?level=2'); assert.equal(await fallback.locator('#waitingArea .piece').count(), 7);
  await fallback.locator('#waitingArea .piece[data-id="camera"] .piece-grip').click(); await fallback.locator('#rotateBtn').click();
  assert.equal(await fallback.locator('.piece[data-id="camera"]').getAttribute('data-rot'), '1'); await fallbackContext.close();
  log('本地HTML可打开七件关卡，3D不可用时七件平面兼容资源可直接操作');
  assert.deepEqual(report.errors, []); assert.deepEqual(report.failedRequests, []); report.passed = true;
}
main().catch(async error => { console.error(error); report.failure = error.stack; try { console.log(JSON.stringify(await inspect(), null, 2)); await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/orders-failure.png'), fullPage: true }); } catch (_) {} process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) server.close(); await fs.writeFile(path.join(ROOT, 'orders-browser-results.json'), JSON.stringify(report, null, 2) + '\n'); });
