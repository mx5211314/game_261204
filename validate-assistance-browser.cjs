'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const Rules = require('./puzzle-rules.js');
const Storage = require('./parcel-storage.js');
const { createPreviewServer } = require('./server.cjs');
const report = { checkedOn: '2026-12-05', checks: [], errors: [], layouts: [], physicalDeviceAcceptance: false, passed: false };
let browser, server, base;
const log = message => { report.checks.push(message); console.log('通过：' + message); };
const read = page => page.evaluate(() => window.ParcelExperience.inspect());
async function ready(page) { await page.waitForFunction(() => window.ParcelExperience); }
async function idle(page) { await ready(page); await page.waitForFunction(() => ParcelExperience.inspect().mode === '2d' || ParcelExperience.inspect().sleeping, undefined, { timeout: 25000 }); }
async function open(context, level = 1) { const page = await context.newPage(); page.on('pageerror', error => report.errors.push(error.message)); await page.goto(base + '/game.html?level=' + level); await idle(page); return page; }
async function keyboardPlace(page, id, x, y) {
  const button = page.locator('.piece[data-id="' + id + '"]');
  await button.focus(); await page.keyboard.press('Enter');
  for (let i = 0; i < x; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < y; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
}
async function hint(page, stage = 1) {
  for (let i = 0; i < stage; i++) { await page.locator('#quickHintBtn').click(); await page.waitForFunction(() => !ParcelExperience.inspect().assist.busy); }
  const info = await read(page); assert(info.assist.suggestion); return info.assist.suggestion;
}
async function main() {
  server = createPreviewServer({ lan: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await open(context);
  assert.equal((await read(page)).assist.tutorialStage, 'place');
  assert.equal(await page.locator('#assistTitle').textContent(), '先装进第一件');
  for (const size of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 390, height: 844 }, { width: 430, height: 932 }, { width: 1440, height: 1000 }]) {
    await page.setViewportSize(size); await idle(page);
    const layout = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, panel: document.querySelector('#assistPanel').getBoundingClientRect().bottom, height: innerHeight, controls: document.querySelector('.play-controls').getBoundingClientRect().bottom, clipped: ParcelExperience.inspect().layouts.filter(p => p.visible && (p.x < 2 || p.y < 2 || p.x + p.w > ParcelExperience.inspect().width - 2 || p.y + p.h > ParcelExperience.inspect().height - 2)) }));
    report.layouts.push(layout); assert(layout.scroll <= size.width); assert(layout.panel < size.height); assert.deepEqual(layout.clipped, []);
    if (size.height >= 844) assert(layout.controls <= size.height, '常见高屏保留首屏操作按钮');
  }
  await page.setViewportSize({ width: 390, height: 844 }); await idle(page);
  await page.screenshot({ path: 'validation-screenshots/assistance-tutorial-390.png', fullPage: true });
  log('首次引导在五种窗口可见、无横向溢出，常见高屏操作栏在首屏，托盘模型完整');
  // 原生触摸拖入首件，验证引导不会拦截拾取或改变拖放坐标。
  const target = await page.evaluate(() => {
    const info = ParcelExperience.inspect(), item = info.layouts.find(p => p.id === 'cake'), tray = document.querySelector('#waitingArea').getBoundingClientRect(), box = document.querySelector('#packingGrid').getBoundingClientRect();
    const button = document.querySelector('.piece[data-id="cake"]').getBoundingClientRect();
    for (let fy = .2; fy < 1; fy += .1) for (let fx = .2; fx < 1; fx += .1) {
      const x = tray.left + item.x + item.w * fx, y = tray.top + item.y + item.h * fy;
      if (y < innerHeight && ParcelExperience.hitTest(x, y) === 'cake') return { start: { x, y }, end: { x: box.x + (2 * (x - button.x) / button.width) * box.width / 4, y: box.y + (2 * (y - button.y) / button.height) * box.height / 4 } };
    }
  });
  assert(target);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [target.start] });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: target.start.x + (target.end.x - target.start.x) * i / 10, y: target.start.y + (target.end.y - target.start.y) * i / 10 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert((await read(page)).state.pieces.find(p => p.id === 'cake').inBox);
  assert((await read(page)).assist.tutorial.placed); assert.equal(await page.locator('.drag-ghost').count(), 0);
  await page.reload(); await idle(page); assert((await read(page)).assist.tutorial.placed); assert.notEqual((await read(page)).assist.tutorialStage, 'place');
  const stable = await page.evaluate(() => {
    const info = ParcelExperience.inspect(), item = info.layouts.find(p => p.id === 'umbrella'), tray = document.querySelector('#waitingArea').getBoundingClientRect();
    for (let fy = .1; fy < 1; fy += .1) for (let fx = .1; fx < 1; fx += .1) {
      const x = tray.left + item.x + item.w * fx, y = tray.top + item.y + item.h * fy;
      if (y < innerHeight && ParcelExperience.hitTest(x, y) === 'umbrella') return { x, y, top: document.querySelector('#packingGrid').getBoundingClientRect().top };
    }
  });
  assert(stable); await page.mouse.move(stable.x, stable.y); await page.mouse.down();
  assert.equal(await page.locator('#packingGrid').evaluate(e => e.getBoundingClientRect().top), stable.top, '抓取时不应因旋转引导出现而移动纸箱');
  await page.keyboard.press('Escape'); await page.mouse.up();
  await page.locator('.piece[data-id="umbrella"]').focus();
  assert.equal((await read(page)).assist.tutorialStage, 'rotate');
  await page.locator('#rotateBtn').click(); assert((await read(page)).assist.tutorial.rotated);
  await page.reload(); await idle(page); assert((await read(page)).assist.tutorial.rotated);
  log('原生触摸成功放入首件后结束拿放引导，旋转引导按操作出现并跨刷新记住');
  const before = (await read(page)).state;
  await hint(page);
  assert.equal((await read(page)).assist.hintStage, 1);
  assert.equal(await page.locator('.hint-piece').count(), 0);
  await hint(page); assert.equal((await read(page)).assist.hintStage, 2); assert.equal(await page.locator('.hint-piece').count(), 1);
  await hint(page); assert.equal((await read(page)).assist.hintStage, 3); assert.equal(await page.locator('#hintPlacement').isVisible(), true);
  assert.deepEqual((await read(page)).state, before);
  await page.screenshot({ path: 'validation-screenshots/assistance-hint-390.png', fullPage: true });
  await page.locator('#undoBtn').click(); assert.equal((await read(page)).assist.suggestion, null); assert.equal(await page.locator('#hintPlacement').isVisible(), false);
  log('工作线程提示依次给思路、标物件、示落点，提示不计步，撤销会清除过期建议');
  await page.locator('#pauseBtn').click(); assert.equal(await page.locator('#assistPanel').isVisible(), false);
  await page.locator('#hintBtn').click(); await page.waitForFunction(() => !ParcelExperience.inspect().assist.busy);
  assert.equal((await read(page)).paused, false); assert((await read(page)).assist.suggestion);
  log('暂停菜单也可获取同一套提示，弹窗期间引导不遮挡操作');
  await context.close();
  const flat = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await flat.route('**/vendor/pile3d.bundle.js', route => route.fulfill({ contentType: 'text/javascript', body: 'window.ParcelPile3D={create:()=>null};' }));
  const fp = await open(flat, 1);
  await fp.locator('#assistSkip').click(); await fp.reload(); await ready(fp); assert.equal((await read(fp)).assist.tutorial.skipped, true);
  await keyboardPlace(fp, 'cake', 1, 1);
  const rescue = await hint(fp, 2); assert.equal(rescue.kind, 'takeOut'); assert.equal(rescue.id, 'cake');
  await fp.locator('.piece[data-id="cake"]').focus(); await fp.locator('#takeOutBtn').click();
  assert.equal((await read(fp)).assist.suggestion, null);
  log('平面模式无解局面会标出应拿出的蛋糕；跳过引导跨刷新保存');
  for (const id of [1, 2, 3]) {
    await fp.goto(base + '/game.html?level=' + id); await ready(fp);
    for (let step = 0; step < 45 && (await read(fp)).phase === 'playing'; step++) {
      const next = await hint(fp);
      const piece = fp.locator('.piece[data-id="' + next.id + '"]');
      if (next.kind === 'rotate') { await piece.focus(); await fp.locator('#rotateBtn').click(); }
      else if (next.kind === 'takeOut') { await piece.focus(); await fp.locator('#takeOutBtn').click(); }
      else await keyboardPlace(fp, next.id, next.x, next.y);
    }
    await fp.waitForFunction(() => ParcelExperience.inspect().phase === 'finished');
    assert(Rules.solved((await read(fp)).state));
  }
  log('平面兼容与键盘操作逐条执行提示，三关均完成封箱');
  await flat.close();
  const legacy = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const oldState = Rules.place(Rules.createState(2), 'cake', 0, 0);
  await legacy.addInitScript(({ key, state }) => { localStorage.setItem(key, JSON.stringify({ version: 1, state, history: [], trayPose: 1 })); }, { key: Storage.saveKey(2), state: oldState });
  const lp = await open(legacy, 2); assert.deepEqual((await read(lp)).state, oldState); assert.notEqual((await read(lp)).assist.tutorialStage, 'place');
  await lp.goto(base + '/phone.html'); await lp.waitForFunction(() => document.querySelector('#phoneQr').complete && document.querySelector('#phoneQr').naturalWidth > 0);
  const address = await lp.locator('#phoneAddress').getAttribute('href'); assert(address && !address.includes('127.0.0.1'));
  await lp.screenshot({ path: 'validation-screenshots/phone-preview-390.png', fullPage: true });
  const decoded = await lp.evaluate(async () => { if (typeof BarcodeDetector === 'undefined') return null; const detector = new BarcodeDetector({ formats: ['qr_code'] }); const values = await detector.detect(document.querySelector('#phoneQr')); return values[0]?.rawValue || null; });
  if (decoded) assert.equal(decoded, address); report.qrDecodedInBrowser = !!decoded;
  await legacy.close(); log('旧第二关存档原样恢复；手机页显示局域网地址与本地生成二维码');
  const local = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const localPage = await local.newPage(); localPage.on('pageerror', error => report.errors.push(error.message));
  await localPage.goto(pathToFileURL(path.join(__dirname, 'game.html')).href); await idle(localPage);
  await hint(localPage, 3); assert((await read(localPage)).assist.suggestion);
  await local.close(); log('直接打开本地 HTML 也可使用提示，不依赖账号或联网');
  const blocked = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await blocked.addInitScript(() => { Storage.prototype.setItem = function () { throw new DOMException('blocked', 'QuotaExceededError'); }; });
  const bp = await open(blocked); await keyboardPlace(bp, 'cake', 0, 0);
  assert((await read(bp)).state.pieces.find(p => p.id === 'cake').inBox);
  assert((await bp.locator('#gentleNote').textContent()).includes('未允许保存'));
  await blocked.close(); log('存储被禁用时仍可操作，引导不会掩盖无法保存的提醒');
  assert.deepEqual(report.errors, []); report.passed = true;
}
main().catch(error => { report.failure = error.stack; console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) await new Promise(resolve => server.close(resolve)); await fs.writeFile('assistance-browser-results.json', JSON.stringify(report, null, 2) + '\n'); });
