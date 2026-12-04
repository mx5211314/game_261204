'use strict';
// 浅盘物品堆专项：允许边缘遮挡，使用真实命中确认可拿取。
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const KEY = 'just-one-more-first-order-v2-empty-box';
const report = { date: '2026-12-04', feature: '浅盘物品堆、拿起反馈与翻动', layouts: [], pageErrors: [], physicalDeviceAcceptance: false };
const root = __dirname;
const selector = id => '.piece[data-id="' + id + '"]';
const settle = page => page.waitForTimeout(420);
const snapshot = page => page.evaluate(() => {
  const box = element => { const r = element.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height, right: r.right + scrollX, bottom: r.bottom + scrollY }; };
  const tray = box(document.querySelector('#waitingArea'));
  const pieces = [...document.querySelectorAll('#waitingArea .piece')].map(element => ({ id: element.dataset.id, box: box(element), art: box(element.querySelector('img')), angle: parseFloat(getComputedStyle(element).getPropertyValue('--art-scatter')), grip: [parseFloat(element.style.getPropertyValue('--grip-width')), parseFloat(element.style.getPropertyValue('--grip-height'))] }));
  const controls = box(document.querySelector('.play-controls'));
  const grid = box(document.querySelector('#packingGrid'));
  return {
    viewport: [innerWidth, innerHeight], content: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    trayHeight: tray.h, cartonSize: box(document.querySelector('#carton')).w, controlsBottom: controls.bottom, controlsRequireScroll: controls.bottom > innerHeight,
    cellSize: grid.w / 4, squareCells: Math.abs(grid.w - grid.h) < 1,
    targetsAtLeast44: pieces.every(piece => piece.grip.every(n => n >= 44)),
    contained: pieces.every(piece => [piece.box, piece.art].every(r => r.x >= tray.x - 1 && r.right <= tray.right + 1 && r.y >= tray.y - 1 && r.bottom <= tray.bottom + 1)),
    targetsOverlap: pieces.some((a, i) => pieces.some((b, j) => j > i && a.box.x < b.box.right && a.box.right > b.box.x && a.box.y < b.box.bottom && a.box.bottom > b.box.y)),
    artworkScattered: pieces.every(piece => Math.abs(piece.angle) >= 4 && Math.abs(piece.angle) <= 25),
    imagesLoaded: [...document.images].every(img => img.complete && img.naturalWidth > 0)
  };
});
async function reachable(page) {
  const results = [];
  for (const id of ['cake', 'gift', 'shoes', 'umbrella']) {
    const element = page.locator(selector(id));
    await element.scrollIntoViewIfNeeded(); await settle(page);
    const hits = await element.evaluate(button => {
      const r = button.querySelector('img').getBoundingClientRect();
      return [[0, 0], [-8, 0], [8, 0], [0, -8], [0, 8]].map(([dx, dy]) => document.elementFromPoint(r.x + r.width / 2 + dx, r.y + r.height / 2 + dy)?.closest('.piece')?.dataset.id);
    });
    assert(hits.every(hit => hit === id), id + ' 中心拿取区域被遮挡：' + hits.join(','));
    results.push(id);
  }
  return results;
}
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  try {
    const context = await browser.newContext({ hasTouch: true, isMobile: true });
    const page = await context.newPage();
    page.on('pageerror', error => report.pageErrors.push(error.message));
    for (const [width, height] of [[320, 568], [360, 640], [360, 740], [390, 844], [430, 932], [1440, 1000], [800, 500]]) {
      await page.setViewportSize({ width, height });
      await page.goto(pathToFileURL(path.join(root, 'game.html')).href);
      await page.locator('#resetBtn').click();
      if (await page.locator('#resetOverlay').isVisible()) await page.locator('#confirmReset').click();
      await settle(page);
      const poses = [];
      for (let pose = 0; pose < 3; pose++) {
        await page.keyboard.press('Escape'); await settle(page);
        const initial = await snapshot(page);
        initial.reachable = await reachable(page);
        await page.locator(selector('umbrella') + ' .piece-grip').click();
        await page.locator('#rotateBtn').click(); await page.keyboard.press('Escape'); await settle(page);
        assert.equal(await page.locator(selector('umbrella')).getAttribute('data-rot'), '1');
        const vertical = await snapshot(page);
        vertical.reachable = await reachable(page);
        for (const layout of [initial, vertical]) {
          assert.equal(layout.content[0], width, '不应横向溢出');
          assert(layout.targetsAtLeast44 && layout.contained && layout.imagesLoaded && layout.artworkScattered && layout.squareCells, JSON.stringify(layout));
          assert(layout.cellSize >= 44, '每格不得小于 44px');
        }
        assert(initial.targetsOverlap, '初始应体现物品堆的边缘叠放');
        assert(Math.abs(initial.cartonSize - vertical.cartonSize) < 1, '雨伞旋转时纸箱尺寸应稳定');
        assert(vertical.trayHeight > initial.trayHeight, '待装区应给竖伞留出高度');
        poses.push({ initial, vertical });
        if (pose === 0 && [320, 360, 390, 800].includes(width) && height !== 640) {
          await page.evaluate(() => scrollTo(0, 0));
          await page.screenshot({ path: path.join(root, 'validation-screenshots', 'pile-vertical-' + width + '.png'), fullPage: true });
        }
        await page.locator('#undoBtn').click(); await page.keyboard.press('Escape'); await settle(page);
        if (pose === 0 && [320, 360, 390, 800].includes(width) && height !== 640) {
          await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
          await page.screenshot({ path: path.join(root, 'validation-screenshots', 'pile-initial-' + width + '.png'), fullPage: true });
        }
        const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
        await page.locator('#shakeBtn').tap(); await page.waitForTimeout(650);
        const after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
        assert.deepEqual(after.state, before.state, '翻动不能改变装箱步数、物件朝向与落点');
        assert.deepEqual(after.history, before.history, '翻动不能制造或清空撤销历史');
        assert.equal(after.trayPose, (pose + 1) % 3, '一次轻触只翻动一次');
        if (pose === 0) {
          await page.reload(); await settle(page);
          assert.equal((await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY)).trayPose, 1, '刷新应保留物品堆摆放');
        }
      }
      report.layouts.push({ viewport: [width, height], poses });
      console.log('通过：' + width + ' × ' + height + '，三种叠放、横竖伞命中、翻动与续玩');
    }
    await page.setViewportSize({ width: 390, height: 844 });
    for (const id of ['cake', 'gift', 'shoes', 'umbrella']) {
      for (let n = 1; n <= 4; n++) {
        await page.locator(selector(id) + ' .piece-grip').click();
        await page.locator('#rotateBtn').click(); await page.keyboard.press('Escape'); await settle(page);
        assert.equal(await page.locator(selector(id)).getAttribute('data-rot'), String(n % 4));
        await reachable(page);
      }
    }
    report.allOrientationsReachable = true;
    assert.deepEqual(report.pageErrors, []);
    report.passed = true;
    await fs.writeFile(path.join(root, 'layout-validation-results.json'), JSON.stringify(report, null, 2) + '\n');
    console.log('通过：四件物品所有朝向真实命中；布局验证完成');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
