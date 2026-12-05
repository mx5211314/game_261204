'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const Rules = require('./puzzle-rules.js');
const report = { checkedOn: '2026-12-05', checks: [], layouts: [], errors: [], physicalDeviceAcceptance: false, passed: false };
const root = __dirname;
let browser, server, base;
const log = message => { report.checks.push(message); console.log('通过：' + message); };
const read = page => page.evaluate(() => window.ParcelExperience.inspect());
async function idle(page) {
  await page.waitForFunction(() => window.ParcelExperience?.inspect().mode === '3d');
  await page.waitForFunction(() => window.ParcelExperience.inspect().sleeping, undefined, { timeout: 20000 });
}
async function clean(page, moves) {
  assert.equal(await page.locator('.drag-ghost').count(), 0, '松手或取消后不能残留拖影');
  assert.equal(await page.locator('.is-dragging').count(), 0);
  assert.equal((await read(page)).dragging, null);
  assert.equal((await read(page)).held, null);
  if (moves !== undefined) assert.equal((await read(page)).state.moves, moves);
}
async function visibleBounds(page) {
  const data = await page.evaluate(() => {
    const info = window.ParcelExperience.inspect();
    return { width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth, trayWidth: info.width, trayHeight: info.height, clipped: info.layouts.filter(p => p.visible && (p.x < 3 || p.y < 3 || p.x + p.w > info.width - 3 || p.y + p.h > info.height - 3)) };
  });
  report.layouts.push(data); assert.deepEqual(data.clipped, [], '整个模型投影必须留在托盘内');
  assert(data.scrollWidth <= data.width, '不能产生横向滚动');
}
async function point(page, id) {
  await page.locator('#waitingArea').scrollIntoViewIfNeeded();
  return page.evaluate(id => {
    const r = document.querySelector('#waitingArea').getBoundingClientRect();
    const layout = window.ParcelExperience.inspect().layouts.find(p => p.id === id);
    const candidates = [];
    for (let fy = .1; fy < 1; fy += .1) for (let fx = .1; fx < 1; fx += .1) {
      const x = r.left + layout.x + layout.w * fx, y = r.top + layout.y + layout.h * fy;
      if (y < 0 || y >= innerHeight || window.ParcelExperience.hitTest(x,y) !== id) continue;
      candidates.push({x,y,fx,fy});
    }
    candidates.sort((a,b) => Math.abs(a.fx-.5)+Math.abs(a.fy-.5)-Math.abs(b.fx-.5)-Math.abs(b.fy-.5));
    return candidates[0];
  },id);
}
async function target(page, id, x, y) {
  const start = await point(page,id); assert(start, '物品应能直接拾取：'+id);
  const grip = await page.locator('#waitingArea .piece[data-id="'+id+'"]').boundingBox();
  const grid = await page.locator('#packingGrid').boundingBox();
  const info = await read(page); const piece = info.state.pieces.find(p=>p.id===id); const {w,h}=Rules.size(piece);
  return { start, end:{x:grid.x+(x+w*(start.x-grip.x)/grip.width)*grid.width/info.cols,y:grid.y+(y+h*(start.y-grip.y)/grip.height)*grid.height/info.rows}, grid };
}
async function mouseDrag(page,start,end) {
  await page.mouse.move(start.x,start.y); await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:12}); await page.mouse.up();
}
async function main() {
  server = http.createServer(async (request, response) => {
    try {
      const filename = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
      const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(filename)];
      if (!filename.startsWith(root + path.sep) || !mime) throw Error('404');
      response.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' }); response.end(await fs.readFile(filename));
    } catch (_) { response.writeHead(404); response.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({executablePath:process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const page=await context.newPage(); page.on('pageerror',error=>report.errors.push(error.message));
  await page.goto(base + '/game.html?level=3'); await idle(page);
  for (const size of [{width:320,height:568},{width:360,height:640},{width:390,height:844},{width:430,height:932}]) {
    await page.setViewportSize(size); await idle(page); await visibleBounds(page);
  }
  log('第三关四种手机尺寸下，模型完整显示且无横向溢出');
  await page.setViewportSize({width:390,height:844}); await idle(page);
  await page.locator('#waitingArea').scrollIntoViewIfNeeded();
  let start=await point(page,'thermos'); assert(start); await page.mouse.click(start.x,start.y);
  const grid=await page.locator('#packingGrid').boundingBox();
  await page.mouse.click(grid.x+grid.width*.5,grid.y+grid.height*.88); await clean(page,0);
  assert((await read(page)).state.pieces.every(p=>!p.inBox));
  log('点选再误点空箱不会自动装入');
  for (let round=0;round<8;round++) {
    start=await point(page,'thermos'); assert(start);
    const tray=await page.locator('#waitingArea').boundingBox();
    await page.mouse.move(start.x,start.y); await page.mouse.down();
    for (const [x,y] of [[tray.x+3,tray.y+3],[tray.x+tray.width-3,tray.y+4],[tray.x+tray.width-2,tray.y+tray.height-3],[tray.x+3,tray.y+tray.height-3],[tray.x+tray.width*.5,tray.y-12],[tray.x+tray.width*.5,tray.y+tray.height*.5]]) {
      await page.mouse.move(x,y,{steps:3});
      assert(await page.locator('.drag-ghost').count()<=1); await visibleBounds(page);
    }
    await page.mouse.up(); await clean(page,0); await idle(page);
  }
  log('长水壶连续8轮拖向四角并反复跨出托盘，步数不变且无残留拖影');
  for(let turn=0;turn<4;turn++){await page.locator('#rotateBtn').click();await idle(page);await visibleBounds(page);}
  for(let turn=0;turn<4;turn++)await page.locator('#undoBtn').click();
  await idle(page); await clean(page,0);
  for(let n=0;n<5;n++){await page.locator('#shakeBtn').click();await idle(page);await visibleBounds(page);}
  log('四次旋转、撤销和5次晃动后模型仍完整且能稳定休眠');
  const candidate=await target(page,'camera',4,3);
  await mouseDrag(page,candidate.start,{x:candidate.end.x+12,y:candidate.end.y});
  await clean(page,0); assert(!(await read(page)).state.pieces.find(p=>p.id==='camera').inBox);
  log('物品有一部分伸出箱沿时，原本四舍五入可吸附的位置也不会误放');
  let drag=await target(page,'camera',4,3);
  await page.mouse.move(drag.start.x,drag.start.y);await page.mouse.down();await page.mouse.move(drag.end.x,drag.end.y,{steps:12});
  assert.equal(await page.locator('#dropPreview').evaluate(e=>!e.hidden&&!e.classList.contains('invalid')),true);
  await page.mouse.up();
  await clean(page,1); assert((await read(page)).state.pieces.find(p=>p.id==='camera').inBox);
  await page.locator('#undoBtn').click(); await idle(page);
  log('完整进入箱内并出现绿色落点后可正常放入、撤销');
  drag=await target(page,'camera',4,3);
  await page.mouse.move(drag.start.x,drag.start.y);await page.mouse.down();await page.mouse.move(drag.end.x,drag.end.y,{steps:8});
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 2, clientY: 2, bubbles: true })));
  await page.mouse.up();await clean(page,0);
  log('松手坐标突然移出纸箱时重新判定，不沿用上一次绿色落点');
  drag=await target(page,'camera',4,3);
  await page.mouse.move(drag.start.x,drag.start.y);await page.mouse.down();await page.mouse.move(drag.end.x,drag.end.y,{steps:8});
  await page.evaluate(() => document.querySelector('#waitingArea').releasePointerCapture(1));
  await page.mouse.move(drag.end.x+1,drag.end.y);await page.mouse.up();await clean(page,0);
  log('丢失指针捕获时取消拖动，不残留物理抓取或误装箱');
  drag=await target(page,'camera',4,3);
  await page.mouse.move(drag.start.x,drag.start.y);await page.mouse.down();await page.mouse.move(drag.end.x,drag.end.y,{steps:8});
  await page.keyboard.press('Escape');await page.mouse.up();await clean(page,0);
  const cdp=await context.newCDPSession(page);drag=await target(page,'camera',4,3);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:drag.start.x,y:drag.start.y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:drag.end.x,y:drag.end.y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await clean(page,0);
  drag=await target(page,'camera',4,3);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:drag.start.x,y:drag.start.y}]});
  for (let n=1;n<=8;n++) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:drag.start.x+(drag.end.x-drag.start.x)*n/8,y:drag.start.y+(drag.end.y-drag.start.y)*n/8}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await clean(page,1);
  assert((await read(page)).state.pieces.find(p=>p.id==='camera').inBox);
  await page.reload();await idle(page);assert((await read(page)).state.pieces.find(p=>p.id==='camera').inBox);
  await page.locator('#undoBtn').click();await idle(page);await clean(page,0);
  log('触摸拖入成功，刷新后摆放与撤销历史恢复');
  drag=await target(page,'camera',4,3);
  await page.mouse.move(drag.start.x,drag.start.y);await page.mouse.down();await page.mouse.move(drag.end.x,drag.end.y,{steps:8});
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.mouse.up();await clean(page,0);
  log('Escape、触摸取消及窗口失焦都会清理拖影和物理抓取');
  for (const level of [1,2,3]){await page.goto(base + '/game.html?level='+level);await idle(page);await visibleBounds(page);}
  await page.reload();await idle(page);await visibleBounds(page);
  assert.equal((await read(page)).state.moves,0);
  await page.screenshot({path:path.join(root,'validation-screenshots/drag-boundaries-390.png'),fullPage:true});
  log('三关切换与刷新续玩保留，未改动玩家当前浏览器存档');
  await context.close();
  const flat=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await flat.route('**/vendor/pile3d.bundle.js',route=>route.fulfill({contentType:'text/javascript',body:'window.ParcelPile3D={create:()=>null};'}));
  const fp=await flat.newPage();fp.on('pageerror',error=>report.errors.push(error.message));
  await fp.goto(base + '/game.html?level=3');
  const art=await fp.locator('#waitingArea .piece[data-id="camera"] img').boundingBox();
  const box=await fp.locator('#packingGrid').boundingBox();
  await mouseDrag(fp,{x:art.x+art.width/2,y:art.y+art.height/2},{x:box.x+box.width*.90,y:box.y+box.height*.875});
  assert.equal(await fp.locator('#packingGrid .piece[data-id="camera"]').count(),1);
  assert.equal(await fp.locator('.drag-ghost').count(),0);
  await fp.locator('#undoBtn').click();assert.equal(await fp.locator('#waitingArea .piece[data-id="camera"]').count(),1);
  await flat.close();log('平面兼容模式仍可拖入与撤销且无残留拖影');
  assert.deepEqual(report.errors,[]);report.passed=true;
}
main().catch(error=>{console.error(error);report.failure=error.stack;process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close();await fs.writeFile(path.join(root,'drag-boundary-results.json'),JSON.stringify(report,null,2)+'\n');});
