'use strict';
// 仅用于开发验收，Playwright 不是游戏运行依赖。
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const KEY = 'just-one-more-first-order-v2-empty-box';
const REVIEW_KEY = 'parcel-proposal-review-v1';
const report = { date: '2026-12-04', environment: 'Edge / Playwright 隔离无头上下文 / CDP 原生触摸', checks: [], layouts: [], pageErrors: [], failedResponses: [], physicalDeviceAcceptance: false, firstplay: 'pending' };
const screenshotDir = path.join(__dirname, 'validation-screenshots');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.md': 'text/plain' };
const server = http.createServer(async (req, res) => {
  try {
    const file = path.resolve(__dirname, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(__dirname + path.sep) || !mime[path.extname(file)]) throw Error('Not found');
    const content = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] + '; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(content);
  } catch { res.writeHead(404); res.end('Not found'); }
});
let browser, page, cdp, base;
const sel = id => '.piece[data-id="' + id + '"]';
const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
const item = async id => (await save()).state.pieces.find(p => p.id === id);
const settle = () => page.waitForTimeout(420);
const passed = text => { report.checks.push(text); console.log('通过：' + text); };
async function tap(selector) {
  const target = page.locator(selector);
  await target.scrollIntoViewIfNeeded();
  await settle();
  assert(await target.isEnabled(), selector + ' 不可用');
  const b = await target.boundingBox();
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  // 移动浏览器可能延迟生成兼容 click，等候真实按钮动作完成。
  await page.waitForTimeout(360);
}
async function gesture(start, end, cancel = false) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  for (let n = 1; n <= 6; n++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + (end.x - start.x) * n / 6, y: start.y + (end.y - start.y) * n / 6 }] });
    await page.waitForTimeout(20);
  }
    const preview = await page.locator('#dropPreview').evaluate(p => ({ hidden: p.hidden, invalid: p.classList.contains('invalid'), left: p.style.left, top: p.style.top }));
  await cdp.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
  await settle();
  return preview;
}
async function drag(id, x, y, fx = .5, fy = .5, cancel = false) {
  await page.locator(sel(id)).scrollIntoViewIfNeeded();
  await settle();
  const p = await page.evaluate(({ id, x, y, fx, fy, key }) => {
    const a = document.querySelector('.piece[data-id="' + id + '"] img').getBoundingClientRect();
    const g = document.querySelector('#packingGrid').getBoundingClientRect();
    const state = JSON.parse(localStorage.getItem(key))?.state || window.ParcelPuzzle.createState();
    const s = window.ParcelPuzzle.size(state.pieces.find(p => p.id === id));
    return { start: { x: a.x + a.width * fx, y: a.y + a.height * fy }, end: { x: g.x + (x + s.w * fx) * g.width / 4, y: g.y + (y + s.h * fy) * g.height / 4 } };
  }, { id, x, y, fx, fy, key: KEY });
  return gesture(p.start, p.end, cancel);
}
async function reset() {
  await tap('#resetBtn');
  if (await page.locator('#resetOverlay').isVisible()) await tap('#confirmReset');
  await settle();
}
async function main() {
  await fs.mkdir(screenshotDir, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  report.browserVersion = browser.version();
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  page = await context.newPage(); page.setDefaultTimeout(5000);
  page.on('pageerror', e => report.pageErrors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) report.failedResponses.push({ url: r.url(), status: r.status() }); });
  cdp = await context.newCDPSession(page);
  await page.goto(base + '/game.html'); await settle();
  assert.equal(await page.locator('#packingGrid .piece').count(), 0);
  assert.equal(await page.locator('#waitingArea .piece').count(), 4);
  await page.screenshot({ path: path.join(screenshotDir, 'initial-360.png'), fullPage: true });
  passed('空箱开局，四件物品全部待装');
  for (const id of ['cake', 'gift', 'shoes', 'umbrella']) {
    await tap(sel(id));
    for (let n = 1; n <= 4; n++) {
      await tap('#rotateBtn'); await settle();
      assert.equal((await item(id)).rot, n % 4, id + ' 第 ' + n + ' 次旋转');
    }
    assert.equal(await page.locator(sel(id)).evaluate(p => parseFloat(p.style.getPropertyValue('--art-angle'))), 360);
  }
  passed('四件物品各连续旋转四次，状态和图案回到完整一圈');
  await reset(); await tap(sel('umbrella')); await tap('#rotateBtn'); await settle();
  const vertical = await page.locator(sel('umbrella')).evaluate(p => {
    const b = p.getBoundingClientRect(), a = p.querySelector('img').getBoundingClientRect(), t = p.parentElement.getBoundingClientRect();
    return { hitWidth: b.width, artWidth: a.width, artHeight: a.height, contained: a.left >= t.left && a.right <= t.right && a.top >= t.top && a.bottom <= t.bottom };
  });
  assert(vertical.contained && vertical.hitWidth >= 44 && vertical.artHeight > vertical.artWidth * 3);
  report.verticalUmbrella = vertical;
  await page.screenshot({ path: path.join(screenshotDir, 'vertical-umbrella-360.png'), fullPage: true });
  // 自适应后 360 × 740 已可容纳；用更矮屏幕单独覆盖滚动拖放。
  await page.setViewportSize({ width: 320, height: 568 }); await settle();
  await drag('umbrella', 3, 0); assert.deepEqual([(await item('umbrella')).x, (await item('umbrella')).y], [3, 0]);
  report.scrolledTouch = { viewport: [320, 568], scrollY: await page.evaluate(() => scrollY), placed: [3, 0] };
  assert(report.scrolledTouch.scrollY > 0, '需覆盖页面滚动后的原生触摸拖放');
  await page.setViewportSize({ width: 360, height: 740 }); await settle();
  const packed = await save();
  await tap('#takeOutBtn');
  assert.equal((await item('umbrella')).inBox, false);
  await tap('#undoBtn'); assert.deepEqual(await save(), packed);
  await page.reload(); assert.deepEqual(await save(), packed);
  await tap(sel('umbrella'));
  const p = await page.evaluate(() => {
    const a = document.querySelector('.piece[data-id="umbrella"] img').getBoundingClientRect(), t = document.querySelector('#waitingArea').getBoundingClientRect();
    return { start: { x: a.x + a.width / 2, y: a.y + a.height / 2 }, end: { x: t.x + t.width * .75, y: t.y + t.height / 2 } };
  });
  await gesture(p.start, p.end); assert.equal((await item('umbrella')).inBox, false);
  await tap('#undoBtn'); assert.deepEqual(await save(), packed);
  await drag('umbrella', 0, 0, .5, .5, true); assert.deepEqual(await save(), packed);
  assert.equal(await page.locator('.drag-ghost').count(), 0); assert.equal(await page.locator('#dropPreview').isVisible(), false);
  passed('竖伞完整显示、拖入最右列、按钮取出、拖回待装、撤销、续玩和触摸取消');
  await reset(); await drag('cake', 0, 0, .2, .7); assert.equal((await item('cake')).inBox, true);
  const beforeInvalid = await save();
  assert.equal((await drag('gift', 0, 0)).invalid, true); assert.deepEqual(await save(), beforeInvalid);
  assert.equal((await drag('gift', 3, 0)).invalid, true); assert.deepEqual(await save(), beforeInvalid);
  passed('偏心抓取准确，碰撞和越界回弹且不计步');
  await reset();
  for (const [id, x, y] of [['cake', 0, 0], ['gift', 2, 0], ['shoes', 0, 2], ['umbrella', 0, 3]]) {
    const preview = await drag(id, x, y);
    assert.deepEqual(preview, { hidden: false, invalid: false, left: x * 25 + '%', top: y * 25 + '%' });
    assert.deepEqual([(await item(id)).x, (await item(id)).y], [x, y]);
  }
  await page.locator('#result').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#resultText').textContent(), '4 步，四件物品都装好了。');
  assert.equal(await page.locator('#carton').evaluate(p => ['closing', 'taping', 'labeling'].every(c => p.classList.contains(c))), true);
  await page.waitForTimeout(450); // 等完成面板动画结束，截图反映最终画面。
  await page.screenshot({ path: path.join(screenshotDir, 'completed-360.png'), fullPage: true });
  await page.reload(); assert.equal(await page.locator('#result').isVisible(), true);
  await tap('#replayBtn'); assert.equal((await save()).history.length, 0); assert.equal((await save()).state.moves, 0);
  passed('四次放入通关、合盖胶带运单、结果续玩和重玩');
  for (const [width, height] of [[320, 568], [360, 740], [390, 844], [430, 932], [1440, 1000]]) {
    await page.setViewportSize({ width, height }); await page.evaluate(() => scrollTo(0, 0)); await settle();
    const layout = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('#waitingArea .piece')].map(p => { const r = p.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, reachable: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.piece') === p }; });
      const controlsBottom = document.querySelector('.play-controls').getBoundingClientRect().bottom;
      return { viewport: [innerWidth, innerHeight], content: [document.documentElement.scrollWidth, document.documentElement.scrollHeight], controlsBottom, controlsRequireScroll: controlsBottom > innerHeight, targetsAtLeast44: boxes.every(b => b.w >= 44 && b.h >= 44), trayTargetsOverlap: boxes.some((a, i) => boxes.some((b, j) => j > i && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y)), centersReachable: boxes.every(b => b.reachable), imagesLoaded: [...document.images].every(i => i.complete && i.naturalWidth > 0) };
    });
    assert.equal(layout.content[0], width); assert(layout.targetsAtLeast44 && layout.trayTargetsOverlap && layout.imagesLoaded); report.layouts.push(layout);
  }
  passed('五种尺寸无横向溢出，物品堆边缘重叠且拿取热区至少44px，实录纵向滚动');
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto(base + '/管理后台.html#firstplay');
  const reviews = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), REVIEW_KEY);
  assert.match(await page.locator('#proposalContent').textContent(), /2026-12-04 · 本轮实测/);
  assert.match(await page.locator('#proposalContent').textContent(), /不再沿用旧版/);
  await page.screenshot({ path: path.join(screenshotDir, 'review-390.png'), fullPage: true });
  assert.equal(await page.locator('#proposalState').textContent(), '待你审核');
  assert(!reviews.reviews['firstplay:V2'] || reviews.reviews['firstplay:V2'].status === 'pending');
  for (const key of ['gameplay:V3', 'visual:V2', 'delivery:V2']) assert.equal(reviews.reviews[key].status, 'approved');
  await page.reload(); assert.equal((await page.evaluate(key => JSON.parse(localStorage.getItem(key)), REVIEW_KEY)).history.length, reviews.history.length);
  await page.locator('#approveProposal').click(); assert.equal(await page.locator('#reviewError').isVisible(), true);
  await page.locator('#returnProposal').click(); assert.match(await page.locator('#reviewError').textContent(), /退回原因/);
  await page.locator('#feedback').fill('自动化隔离测试意见，不代表用户验收'); await page.locator('#returnProposal').click(); await page.reload();
  assert.match(await page.locator('#decisionSummary').textContent(), /自动化隔离测试意见/);
  await page.locator('#reopenProposal').click();
  for (const checkbox of await page.locator('#criteriaList input').all()) await checkbox.check();
  await page.locator('#approveProposal').click(); assert.match(await page.locator('#proposalState').textContent(), /已通过/);
  const download = page.waitForEvent('download'); await page.locator('#exportReview').click(); assert.equal((await download).suggestedFilename(), '方案审核记录.md');
  await page.locator('#reopenProposal').click();
  passed('审核台默认首关待审；审批校验、退回保存、恢复审核、通过和导出在隔离上下文通过');
  await page.goto(pathToFileURL(path.join(__dirname, 'game.html')).href);
  await page.locator(sel('cake')).focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  assert.equal((await item('cake')).inBox, true); await page.reload(); assert.equal((await item('cake')).inBox, true);
  passed('直接打开本地HTML可键盘装入并刷新续玩');
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const mousePage = await desktop.newPage();
  mousePage.on('pageerror', e => report.pageErrors.push(e.message));
  await mousePage.goto(base + '/game.html');
  const cake = mousePage.locator(sel('cake'));
  const from = await cake.boundingBox();
  const to = await mousePage.locator('#packingGrid').boundingBox();
  await mousePage.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await mousePage.mouse.down();
  await mousePage.mouse.move(to.x + to.width / 4, to.y + to.height / 4, { steps: 8 });
  await mousePage.mouse.up();
  assert.equal(await mousePage.locator('#packingGrid .piece').count(), 1);
  await mousePage.locator('#rotateBtn').click();
  assert.equal(await cake.getAttribute('data-rot'), '1');
  await mousePage.locator('#takeOutBtn').click();
  assert.equal(await mousePage.locator('#packingGrid .piece').count(), 0);
  await mousePage.locator('#undoBtn').click();
  assert.equal(await mousePage.locator('#packingGrid .piece').count(), 1);
  await mousePage.locator('#pauseBtn').click();
  assert.equal(await mousePage.locator('#pauseOverlay').isVisible(), true);
  await mousePage.keyboard.press('Escape');
  assert.equal(await mousePage.locator('#pauseOverlay').isVisible(), false);
  await mousePage.locator('#resetBtn').click();
  await mousePage.locator('#cancelReset').click();
  assert.equal(await mousePage.locator('#packingGrid .piece').count(), 1);
  await mousePage.locator('#resetBtn').click();
  await mousePage.locator('#confirmReset').click();
  assert.equal(await mousePage.locator('#packingGrid .piece').count(), 0);
  await desktop.close();
  passed('桌面鼠标拖入、旋转一次、取出与撤销、暂停 Escape、重开取消与确认');
  report.screenshots = ['initial-360.png', 'vertical-umbrella-360.png', 'completed-360.png', 'review-390.png'];
  assert.deepEqual(report.pageErrors, []); assert.deepEqual(report.failedResponses, []); report.passed = true;
  await fs.writeFile(path.join(__dirname, 'browser-validation-results.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('浏览器验证完成：browser-validation-results.json');
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close(); await new Promise(resolve => server.close(resolve));
});
