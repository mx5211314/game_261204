'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { createPreviewServer } = require('./server.cjs');
const Records = require('./play-records.js');
const report = { checkedOn: new Date().toISOString(), checks: [], levels: [], layouts: [], errors: [], physicalDeviceAcceptance: false, passed: false };
let browser, server, base;
const log = text => { report.checks.push(text); console.log('通过：' + text); };
const info = page => page.evaluate(() => ParcelExperience.inspect());
async function ready(page) { await page.waitForFunction(() => window.ParcelExperience); await page.waitForFunction(() => ParcelExperience.inspect().mode === '2d' || ParcelExperience.inspect().sleeping, undefined, { timeout: 22000 }); }
async function keyboardPlace(page, id, x, y) {
  await page.locator('.piece[data-id="' + id + '"]').focus(); await page.keyboard.press('Enter');
  for (let i = 0; i < x; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < y; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
}
async function complete(page) {
  for (let i = 0; i < 70 && (await info(page)).phase === 'playing'; i++) {
    await page.locator('#quickHintBtn').click(); await page.waitForFunction(() => !ParcelExperience.inspect().assist.busy);
    const q = (await info(page)).assist.suggestion; assert(q);
    if (q.kind === 'place') await keyboardPlace(page, q.id, q.x, q.y);
    else { await page.locator('.piece[data-id="' + q.id + '"]').focus(); if (q.kind === 'rotate') await page.keyboard.press('r'); else await page.locator('#takeOutBtn').click(); }
  }
  await page.waitForFunction(() => ParcelExperience.inspect().phase === 'finished');
}
async function settings(page) { await page.locator('#pauseBtn').click(); await page.locator('#settingsBtn').click(); }
async function openRecords(page) { await page.locator('#pauseBtn').click(); await page.locator('#recordsBtn').click(); }
async function choose(page, level) { await page.locator('#orderMenuBtn').click(); await page.locator('.order-option[data-level="' + level + '"]').click(); await ready(page); }
async function layout(page) { return page.evaluate(() => ({ viewport: innerWidth, width: document.documentElement.scrollWidth, height: innerHeight, controls: document.querySelector('.play-controls').getBoundingClientRect().bottom, tray: document.querySelector('#waitingArea').getBoundingClientRect().toJSON(), clipped: ParcelExperience.inspect().layouts.filter(p => p.visible && (p.x < 2 || p.y < 2 || p.x + p.w > ParcelExperience.inspect().width - 2 || p.y + p.h > ParcelExperience.inspect().height - 2)) })); }
async function main() {
  server = createPreviewServer(); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: 'reduce', acceptDownloads: true });
  const page = await context.newPage(); page.on('pageerror', error => report.errors.push(error.message));
  await page.goto(base + '/game.html?level=1'); await ready(page);
  assert.equal((await info(page)).audio.state, 'locked', '不得在用户操作前启动声音');
  for (let id = 1; id <= 10; id++) {
    if (id > 1) { await page.locator('#nextBtn').click(); await ready(page); }
    const start = await info(page); assert.equal(start.levelId, id); assert.equal(start.mode, '3d'); assert.equal(start.bodyCount, start.state.pieces.length);
    const bounds = await layout(page); report.layouts.push({ id, ...bounds }); assert.equal(bounds.width, 390); assert.deepEqual(bounds.clipped, []); assert(bounds.controls <= 845);
    if (id === 4 || id === 6 || id === 10) await page.screenshot({ path: 'validation-screenshots/improvement-level-' + id + '-390.png', fullPage: true });
    await complete(page);
    const end = await info(page); assert.equal(end.best.moves, end.state.moves);
    if (id === 2 || id === 3) assert.equal(end.state.moves, 8);
    assert((await page.locator('#resultBest').textContent()).includes('个人最好'));
    report.levels.push({ id, mode: end.mode, moves: end.state.moves, best: end.best.moves });
    console.log('完成3D第' + id + '关：' + end.state.moves + '步');
  }
  assert(await page.locator('#nextBtn').isHidden());
  assert((await info(page)).audio.played > 0);
  await page.screenshot({ path: 'validation-screenshots/improvement-record-390.png', fullPage: true });
  log('3D十关通过真实界面与工作线程提示完成封箱，新物件齐全、第二三关8步，个人纪录与接下一单正确');
  await settings(page); await page.locator('#soundToggle').click(); assert.equal((await info(page)).settings.muted, true);
  await page.locator('[data-quality="smooth"]').click(); const smooth = await info(page); assert.equal(smooth.pixelRatio, 1); assert.equal(smooth.shadows, false);
  await page.locator('#closeSettingsBtn').click(); await page.reload(); await ready(page);
  assert.equal((await info(page)).settings.quality, 'smooth'); assert.equal((await info(page)).audio.muted, true);
  await settings(page); await page.locator('[data-quality="flat"]').click(); assert.equal((await info(page)).mode, '2d'); await page.locator('#closeSettingsBtn').click();
  for (const id of [5, 6, 9, 10]) {
    await choose(page, id); await page.locator('#replayBtn').click();
    if (id === 5) { for (let i = 0; i < 4; i++) await page.keyboard.press('r'); }
    await complete(page); assert.equal((await info(page)).mode, '2d');
  }
  const playedBefore = (await info(page)).audio.played; assert.equal(playedBefore, 0, '刷新后静音模式不得发声');
  await settings(page); await page.locator('[data-quality="standard"]').click(); await page.locator('#soundToggle').click(); await page.locator('#closeSettingsBtn').click(); await ready(page);
  assert.equal((await info(page)).mode, '3d'); assert.equal((await info(page)).shadows, true);
  log('静音与标准/流畅/平面设置刷新保留，流畅降低像素并关闭阴影，平面可通过新关并切回3D，静音期间不发声');
  await choose(page, 1); await page.locator('#replayBtn').click();
  await page.locator('.piece[data-id="umbrella"]').focus(); for (let i = 0; i < 4; i++) await page.keyboard.press('r');
  await complete(page); assert.equal((await info(page)).best.moves, 4); assert.equal((await info(page)).state.moves, 8);
  const previousCount = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).attempts.filter(a => a.status === 'completed').length, Records.KEY);
  await page.reload(); await ready(page);
  assert.equal((await info(page)).best.moves, 4); assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).attempts.filter(a => a.status === 'completed').length, Records.KEY), previousCount);
  await page.keyboard.press('z'); assert.equal((await info(page)).phase, 'playing'); assert.equal((await info(page)).best.moves, 4);
  await page.locator('#resetBtn').click(); await page.locator('#confirmReset').click(); await complete(page);
  await openRecords(page); const downloadPromise = page.waitForEvent('download'); await page.locator('#exportRecordsBtn').click(); const download = await downloadPromise; const csv = await fs.readFile(await download.path(), 'utf8');
  assert(csv.includes('提示次数')); assert(csv.includes('已完成')); assert(csv.includes('重来'));
  await page.locator('#clearRecordsBtn').click(); await page.locator('#cancelClearRecords').click(); assert.equal((await info(page)).best.moves, 4);
  await page.locator('#closeRecordsBtn').click();
  log('较差成绩不覆盖纪录、刷新不重复计次、通关后撤销与重玩正常；CSV实际下载成功并含提示及重来，取消清除保留记录');
  await choose(page, 6); await page.locator('#replayBtn').click(); await ready(page);
  const touch = await page.evaluate(() => {
    const data = ParcelExperience.inspect(), tray = document.querySelector('#waitingArea').getBoundingClientRect(), grid = document.querySelector('#packingGrid').getBoundingClientRect();
    for (const item of data.layouts.filter(p => /tea|cup/.test(p.id))) {
      const button = document.querySelector('.piece[data-id="' + item.id + '"]').getBoundingClientRect();
      for (let fy = .12; fy < .96; fy += .1) for (let fx = .12; fx < .96; fx += .1) {
        const x = tray.left + item.x + item.w * fx, y = tray.top + item.y + item.h * fy;
        if (y > innerHeight || ParcelExperience.hitTest(x, y) !== item.id) continue;
        return { id: item.id, start: { x, y }, end: { x: grid.left + (x - button.left) / button.width * grid.width / 4, y: grid.top + (y - button.top) / button.height * grid.height / 4 } };
      }
    }
  });
  assert(touch, '新杯子或茶罐应有可直接拿取的位置'); const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch.start] });
  for (let i = 1; i <= 9; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touch.start.x + (touch.end.x - touch.start.x) * i / 9, y: touch.start.y + (touch.end.y - touch.start.y) * i / 9 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert((await info(page)).state.pieces.find(p => p.id === touch.id).inBox); await page.locator('#undoBtn').click(); assert(!(await info(page)).state.pieces.find(p => p.id === touch.id).inBox);
  for (const size of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 430, height: 932 }, { width: 1440, height: 1000 }]) {
    await page.setViewportSize(size); await ready(page); const bounds = await layout(page); report.layouts.push({ id: 6, ...bounds }); assert(bounds.width <= size.width); assert.deepEqual(bounds.clipped, []);
    await settings(page); assert(await page.locator('#closeSettingsBtn').isVisible()); assert(await page.locator('#soundToggle').isVisible());
    await page.screenshot({ path: 'validation-screenshots/improvement-settings-' + size.width + '.png', fullPage: true }); await page.locator('#closeSettingsBtn').click();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const beforeState = (await info(page)).state;
  await openRecords(page); await page.locator('#clearRecordsBtn').click(); await page.locator('#confirmClearRecords').click(); assert.equal((await info(page)).best, null); assert.deepEqual((await info(page)).state, beforeState); await page.locator('#closeRecordsBtn').click();
  log('新增杯子茶罐可原生模拟触摸拖入与撤销，五种屏幕不横向溢出，设置可滚动，清除记录保留当前摆放');
  const blocked = await browser.newContext({ viewport: { width: 320, height: 568 } });
  await blocked.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw Error('blocked'); } }); });
  const blockedPage = await blocked.newPage(); blockedPage.on('pageerror', e => report.errors.push(e.message));
  await blockedPage.goto(base + '/game.html?level=6'); await ready(blockedPage);
  await settings(blockedPage); await blockedPage.locator('[data-quality="flat"]').click(); assert((await blockedPage.locator('#settingsStatus').textContent()).includes('不能保存')); await blockedPage.locator('#closeSettingsBtn').click();
  await complete(blockedPage); assert((await blockedPage.locator('#gentleNote').textContent()).includes('未允许保存')); await openRecords(blockedPage); assert((await blockedPage.locator('#recordsStatus').textContent()).includes('不能保存'));
  await blocked.close(); log('禁用存储仍可设置、完成关卡和查看本次记录，无法保存会明确提示');
  assert.deepEqual(report.errors, []); report.passed = true; await context.close();
}
main().catch(error => { report.failure = error.stack; console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) await new Promise(resolve => server.close(resolve)); await fs.writeFile(path.join(__dirname, 'improvements-browser-results.json'), JSON.stringify(report, null, 2) + '\n'); });
