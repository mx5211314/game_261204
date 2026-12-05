'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const Rules = require('./puzzle-rules.js');
const Layout = require('./tray-layout.js');
const ROOT = __dirname;
const report = { feature: '固定托盘尺寸、两层容量与直接拾取', checks: [], layouts: [], errors: [], passed: false };
let server, browser, base;
const log = message => { report.checks.push(message); console.log('通过：' + message); };
async function settled(page) {
  await page.waitForFunction(() => window.ParcelExperience?.inspect().sleeping, undefined, { timeout: 18000 });
}
async function bounds(page) {
  return page.evaluate(() => {
    const tray = document.querySelector('#waitingArea'); const rect = tray.getBoundingClientRect();
    return { width: rect.width, height: rect.height, scrollWidth: document.documentElement.scrollWidth, viewport: innerWidth, trayScrollWidth: tray.scrollWidth, mode: window.ParcelExperience?.inspect().mode || '2d' };
  });
}
async function pickable(page, id, physical) {
  return page.evaluate(({ id, physical }) => {
    const tray = document.querySelector('#waitingArea').getBoundingClientRect();
    const piece = document.querySelector('#waitingArea .piece[data-id="' + id + '"]');
    if (!piece) return null;
    const box = piece.getBoundingClientRect();
    for (let fy = .12; fy < .96; fy += .1) for (let fx = .12; fx < .96; fx += .1) {
      const x = box.left + box.width * fx, y = box.top + box.height * fy;
      if (x <= tray.left || x >= tray.right || y <= tray.top || y >= tray.bottom) continue;
      if (physical ? window.ParcelExperience.hitTest(x, y) === id : document.elementFromPoint(x, y)?.closest('.piece')?.dataset.id === id) return { x, y };
    }
    return null;
  }, { id, physical });
}
async function selected(page) {
  return page.evaluate(() => document.querySelector('.piece.selected')?.dataset.id);
}
async function main() {
  const tooMany = Array.from({ length: 11 }, (_, i) => ({ id: 'camera-' + i, w: 44, h: 44 }));
  assert.throws(() => Layout.arrange(tooMany, 342, 198), /最多/);
  assert.throws(() => Layout.arrange([{ id: 'large', w: 600, h: 44 }], 342, 198), /超出/);
  for (const width of [284, 324, 342, 382]) for (const count of [4, 7, 10]) for (let rot = 0; rot < 4; rot++) {
    const types = ['cake', 'gift', 'shoes', 'umbrella', 'books', 'camera', 'blocks', 'camera', 'books', 'blocks'].slice(0, count);
    const { height } = Layout.measure(width); const unit = Math.min(44, (height - 24) / 4, (width - 24) / 6);
    const slots = Layout.arrange(types.map((type, i) => { const { w, h } = Rules.size({ type, rot }); return { id: type + i, w: Math.max(44, w * unit), h: Math.max(44, h * unit) }; }), width, height);
    for (const slot of slots) {
      assert(slot.layer < Rules.TRAY_LIMITS.maxLayers);
      assert(slot.x >= 0 && slot.y >= 0 && slot.x + slot.w <= width + .01 && slot.y + slot.h <= height + .01);
      for (const other of slots) if (slot !== other && slot.layer === other.layer) assert(slot.x + slot.w <= other.x + .01 || other.x + other.w <= slot.x + .01 || slot.y + slot.h <= other.y + .01 || other.y + other.h <= slot.y + .01);
    }
  }
  log('4、7、10件及四个朝向均在固定两层内，超出数量或体积会阻止配置');
  server = http.createServer(async (req, res) => {
    try {
      const file = path.resolve(ROOT, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(file)];
      if (!file.startsWith(ROOT + path.sep) || !mime) throw Error('404');
      res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' }); res.end(await fs.readFile(file));
    } catch (_) { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const rulesSource = await fs.readFile(path.join(ROOT, 'puzzle-rules.js'), 'utf8');
  const pileSource = await fs.readFile(path.join(ROOT, 'vendor/pile3d.bundle.js'), 'utf8');
  for (const physical of [true, false]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    if (!physical) await context.route('**/vendor/pile3d.bundle.js', route => route.fulfill({ contentType: 'text/javascript', body: 'window.ParcelPile3D={create:()=>null};' }));
    else await context.route('**/vendor/pile3d.bundle.js', route => route.fulfill({ contentType: 'text/javascript', body: pileSource + '\nconst originalCreate=window.ParcelPile3D.create;window.ParcelPile3D.create=options=>(window.__capacityPile=originalCreate(options));' }));
    const page = await context.newPage(); page.on('pageerror', error => { report.errors.push(error.message); console.error(error.stack); });
    const reference = new Map();
    for (const count of [4, 7, 10]) {
      if (count === 10) await context.route('**/puzzle-rules.js', route => route.fulfill({ contentType: 'text/javascript', body: rulesSource + '\nwindow.ParcelPuzzle.getLevel(2).items.push({id:"camera-copy",type:"camera"},{id:"books-copy",type:"books"},{id:"blocks-copy",type:"blocks"});' }));
      await page.goto(base + '/game.html?level=' + (count === 4 ? 1 : 2));
      if (physical) await settled(page);
      assert.equal(await page.locator('#waitingArea .piece').count(), count);
      for (const width of [320, 390, 430]) {
        await page.setViewportSize({ width, height: 844 });
        await page.waitForFunction(() => { const rect = document.querySelector('#waitingArea').getBoundingClientRect(); return rect.height === window.ParcelTrayLayout.measure(rect.width).height; });
        if (physical) await settled(page);
        const info = await bounds(page); report.layouts.push({ physical, count, ...info });
        assert.equal(info.scrollWidth, width); assert(info.trayScrollWidth <= Math.ceil(info.width), '托盘内容不得横向溢出');
        const key = width;
        if (reference.has(key)) assert.deepEqual([info.width, info.height], reference.get(key));
        else reference.set(key, [info.width, info.height]);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#resetBtn').click();
    if (await page.locator('#resetOverlay').isVisible()) await page.locator('#confirmReset').click();
    if (physical) await settled(page);
    const original = await bounds(page);
    await page.locator('#waitingArea').scrollIntoViewIfNeeded();
    const cameraPoint = await pickable(page, 'camera-copy', physical) || await pickable(page, 'camera', physical);
    assert(cameraPoint, '小物件应有直接拾取位置');
    await page.touchscreen.tap(cameraPoint.x, cameraPoint.y);
    const cameraId = await selected(page);
    assert(['camera', 'camera-copy'].includes(cameraId));
    await page.locator('#rotateBtn').tap();
    assert.deepEqual(await bounds(page), original, '旋转不得扩大托盘');
    await page.locator('#waitingArea .piece[data-id="' + cameraId + '"]').focus();
    await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    assert.equal(await page.locator('#packingGrid .piece[data-id="' + cameraId + '"]').count(), 1);
    await page.locator('#takeOutBtn').tap(); await page.locator('#undoBtn').tap(); await page.locator('#undoBtn').tap();
    assert.deepEqual(await bounds(page), original, '取出与撤销不得扩大托盘');
    if (physical) await settled(page);
    await page.screenshot({ path: path.join(ROOT, 'validation-screenshots/bounded-tray-' + (physical ? '3d' : '2d') + '-390.png'), fullPage: true });
    await page.locator('#waitingArea').scrollIntoViewIfNeeded();
    // 在隔离页面逐件拾取，然后通过物理实例sync移除，验证被遮挡的物件能够逐层露出。
    // 十件组合仅用作容量验证，测试不把它当成正式第二关的可通关解。
    const remaining = new Set(await page.locator('#waitingArea .piece').evaluateAll(elements => elements.map(element => element.dataset.id)));
    for (let step = 0; step < 10; step++) {
      let found;
      for (const id of remaining) { const point = await pickable(page, id, physical); if (point) { found = { id, point }; break; } }
      assert(found, '剩余物件必须能够通过取上层逐件拿出');
      await page.touchscreen.tap(found.point.x, found.point.y);
      assert.equal(await selected(page), found.id);
      remaining.delete(found.id);
      if (physical) {
        await page.evaluate(ids => {
          const state = window.ParcelExperience.inspect().state;
          window.__capacityPile.sync(state.pieces.map(piece => ({ ...piece, inBox: !ids.includes(piece.id) })));
        }, [...remaining]);
        await settled(page);
        assert.equal(await page.evaluate(() => window.ParcelExperience.inspect().bodyCount), remaining.size);
      }
      if (!physical) await page.locator('#waitingArea .piece[data-id="' + found.id + '"]').evaluate(element => { element.style.display = 'none'; });
    }
    log((physical ? '3D' : '平面') + '模式4/7/10件在320、390、430px屏幕尺寸相同，旋转、拿出与撤销不扩容，十个实体可逐层直接拾取');
    await context.close();
  }
  assert.deepEqual(report.errors, []); report.passed = true;
}
main().catch(error => { console.error(error); report.failure = error.stack; process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) server.close(); await fs.writeFile(path.join(ROOT, 'bounded-tray-results.json'), JSON.stringify(report, null, 2) + '\n'); });
