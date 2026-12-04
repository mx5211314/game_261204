'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const ROOT = __dirname;
const report = { date: '2026-12-04', feature: '第二单窄箱与两关连续体验', checks: [], layouts: [], errors: [], failedRequests: [], physicalDeviceAcceptance: false };
let browser, server, page, cdp, base;
const log = message => { report.checks.push(message); console.log('通过：' + message); };
const inspect = () => page.evaluate(() => window.ParcelExperience.inspect());
const current = async () => (await inspect()).state;
const rest = async () => {
  await page.waitForFunction(() => window.ParcelExperience?.inspect().mode === '3d');
  await page.waitForFunction(() => window.ParcelExperience.inspect().sleeping, undefined, { timeout: 15000 });
};
const choose = async id => { await page.locator('#orderMenuBtn').tap(); await page.locator('#orderList [data-level="' + id + '"]').tap(); await rest(); };
async function reset() { await page.locator('#resetBtn').tap(); if (await page.locator('#resetOverlay').isVisible()) await page.locator('#confirmReset').tap(); await rest(); }
async function chipDrag(id, x, y, cancel = false) {
  await page.locator('#packingGrid').scrollIntoViewIfNeeded();
  const s = await current(); const p = s.pieces.find(p => p.id === id); const config = await inspect();
  const dimensions = { cake: [2, 2], gift: [2, 2], shoes: [2, 1], umbrella: [4, 1] }[id];
  const [w, h] = p.rot % 2 ? [...dimensions].reverse() : dimensions;
  const start = await page.locator('.inventory-chip[data-id="' + id + '"]').boundingBox();
  const grid = await page.locator('#packingGrid').boundingBox();
  const from = { x: start.x + start.width / 2, y: start.y + start.height / 2 };
  const to = { x: grid.x + (x + w / 2) * grid.width / config.cols, y: grid.y + (y + h / 2) * grid.height / config.rows };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let n = 1; n <= 10; n++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * n / 10, y: from.y + (to.y - from.y) * n / 10 }] });
    await page.waitForTimeout(20);
  }
  const preview = await page.locator('#dropPreview').evaluate(e => ({ hidden: e.hidden, invalid: e.classList.contains('invalid') }));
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
  page = await context.newPage(); page.setDefaultTimeout(7000);
  page.on('pageerror', e => report.errors.push(e.message)); page.on('requestfailed', r => report.failedRequests.push(r.url()));
  cdp = await context.newCDPSession(page);
  await page.goto(base + '/game.html'); await rest();
  assert.equal((await inspect()).levelId, 1);
  assert.equal((await inspect()).bodyCount, 4);
  await chipDrag('cake', 0, 0); assert((await current()).pieces.find(p => p.id === 'cake').inBox);
  const firstPartial = await current();
  await choose(2); assert.equal((await current()).moves, 0);
  assert.equal(await page.locator('#orderTitle').innerText(), '转个方向');
  assert.deepEqual([(await inspect()).cols, (await inspect()).rows], [3, 5]);
  await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/order2-start-390.png'), fullPage: true });
  const invalid = await chipDrag('umbrella', 0, 0); assert(invalid.invalid && !invalid.hidden); assert.equal((await current()).moves, 0);
  await page.locator('.inventory-chip[data-id="umbrella"]').tap(); assert((await page.locator('#feedback').innerText()).includes('旋转'));
  await page.locator('#rotateBtn').tap(); assert.equal((await current()).pieces.find(p => p.id === 'umbrella').rot, 1);
  const beforeCancel = await current(); await chipDrag('umbrella', 0, 0, true); assert.deepEqual(await current(), beforeCancel);
  const valid = await chipDrag('umbrella', 0, 0); assert(!valid.hidden && !valid.invalid);
  assert((await current()).pieces.find(p => p.id === 'umbrella').inBox);
  const secondPartial = await current();
  await choose(1); assert.deepEqual(await current(), firstPartial);
  await choose(2); assert.deepEqual(await current(), secondPartial);
  await page.reload(); await rest(); assert.deepEqual(await current(), secondPartial);
  await page.locator('#undoBtn').tap(); assert.equal((await current()).moves, 1);
  assert.equal((await inspect()).bodyCount, 4);
  await chipDrag('umbrella', 0, 0);
  await chipDrag('cake', 1, 0); await chipDrag('gift', 1, 2); await chipDrag('shoes', 1, 4);
  await page.locator('#result').waitFor({ state: 'visible', timeout: 6000 });
  assert.equal((await current()).moves, 5); assert.equal((await inspect()).bodyCount, 0);
  assert(await page.locator('#nextBtn').isHidden());
  assert((await inspect()).completed.includes(2));
  await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/order2-completed-390.png'), fullPage: true });
  await page.reload(); assert.equal((await inspect()).levelId, 2); await page.locator('#result').waitFor({ state: 'visible' });
  assert((await page.locator('#carton').boundingBox()).height > 250);
  await page.locator('#replayBtn').tap(); await rest(); assert.equal((await current()).moves, 0); assert.equal((await inspect()).bodyCount, 4);
  log('名称按钮原生触摸拖入；横伞回弹、转向、取消、撤销、五步通关和刷新重玩');
  log('两关状态、撤销历史、通关记录独立保存，切关和刷新后恢复正确');
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [390, 844], [430, 932], [1440, 1000], [800, 500]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(250); await rest();
    const layout = await page.evaluate(() => {
      const r = document.querySelector('#packingGrid').getBoundingClientRect(); const c = document.querySelector('.play-controls').getBoundingClientRect();
      return { viewport: [innerWidth, innerHeight], scrollWidth: document.documentElement.scrollWidth, grid: [r.width, r.height], squareCells: Math.abs(r.width / 3 - r.height / 5) < .7, unit: r.width / 3, controlsBottom: c.bottom + scrollY, chips44: [...document.querySelectorAll('.inventory-chip')].filter(e => !e.hidden).every(e => e.getBoundingClientRect().height >= 44), buttons44: [...document.querySelectorAll('.play-controls button')].every(e => e.getBoundingClientRect().height >= 44) };
    });
    assert.equal(layout.scrollWidth, width); assert(layout.squareCells && layout.unit >= 43.9 && layout.chips44 && layout.buttons44, JSON.stringify(layout));
    if (height >= 740) assert(layout.controlsBottom <= height + 1, '高竖屏应显示全部操作：' + JSON.stringify(layout));
    report.layouts.push(layout);
    if (width === 360 || width === 390) await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/order2-' + width + 'x' + height + '.png'), fullPage: true });
  }
  log('七种尺寸：三乘五正方格、每格至少 44px、名称与操作按钮至少 44px、无横向溢出');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#pauseBtn').tap(); await page.locator('#hintBtn').tap(); assert((await page.locator('#feedback').innerText()).includes('三格宽'));
  await reset();
  await page.locator('.inventory-chip[data-id="umbrella"]').focus(); await page.keyboard.press('r'); await page.keyboard.press('Enter');
  for (let n = 0; n < 6; n++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter'); assert.equal((await current()).pieces.find(p => p.id === 'umbrella').x, 2);
  await page.keyboard.press('z'); await page.keyboard.press('z'); assert.equal((await current()).moves, 0);
  log('第二关专属提示和键盘三列边界、旋转、装入及撤销正确');
  await choose(1); await reset();
  for (const [id, x, y] of [['cake', 0, 0], ['gift', 2, 0], ['shoes', 0, 2], ['umbrella', 0, 3]]) await chipDrag(id, x, y);
  await page.locator('#result').waitFor({ state: 'visible', timeout: 6000 });
  await page.locator('#nextBtn').tap(); await rest(); assert.equal((await inspect()).levelId, 2); assert.equal((await current()).moves, 0);
  log('第一单四步通关后可直接接第二单，第一单通关记录保留');
  const local = await context.newPage();
  await local.goto(pathToFileURL(path.join(ROOT, 'game.html')).href + '?level=2');
  await local.waitForFunction(() => window.ParcelExperience?.inspect().bodyCount === 4);
  assert.equal((await local.evaluate(() => window.ParcelExperience.inspect())).levelId, 2); await local.close();
  log('本地 HTML 可直接打开第二关');
  assert.deepEqual(report.errors, []); assert.deepEqual(report.failedRequests, []); report.passed = true;
}
main().catch(async error => { console.error(error); report.failure = error.stack; try { console.log(JSON.stringify(await inspect(), null, 2)); await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/orders-failure.png'), fullPage: true }); } catch (_) {} process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) server.close(); await fs.writeFile(path.join(ROOT, 'orders-browser-results.json'), JSON.stringify(report, null, 2) + '\n'); });
