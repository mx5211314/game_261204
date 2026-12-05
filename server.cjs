'use strict';
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const root = __dirname;
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.md': 'text/plain', '.txt': 'text/plain', '.png': 'image/png' };
function addresses() {
  const result = [];
  for (const [name, entries] of Object.entries(os.networkInterfaces())) {
    if (/vEthernet|WSL|Docker|VirtualBox|VMware|Loopback|Tailscale|Clash|TUN/i.test(name)) continue;
    for (const entry of entries || []) if (entry.family === 'IPv4' && !entry.internal && !entry.address.startsWith('169.254.')) result.push({ name, address: entry.address });
  }
  return result.sort((a, b) => Number(!/WLAN|Wi-Fi|无线/i.test(a.name)) - Number(!/WLAN|Wi-Fi|无线/i.test(b.name)));
}
function createPreviewServer({ lan = false } = {}) {
  const server = http.createServer(async (req, res) => {
    const reply = (status, type, body) => { res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(req.method === 'HEAD' ? undefined : body); };
    try {
      if (!['GET', 'HEAD'].includes(req.method)) { reply(405, 'text/plain', 'Method not allowed'); return; }
      const url = new URL(req.url, 'http://localhost');
      const port = server.address().port;
      const links = () => addresses().map(entry => ({ interface: entry.name, url: 'http://' + entry.address + ':' + port + '/game.html?level=1' }));
      if (url.pathname === '/__preview/info') { reply(200, 'application/json', JSON.stringify({ lan, port, links: lan ? links() : [], command: 'npm run play:phone' })); return; }
      if (url.pathname === '/__preview/qr.svg' && lan) {
        const list = links(), index = Number(url.searchParams.get('index') || 0);
        if (!Number.isInteger(index) || !list[index]) { reply(404, 'text/plain', 'Not found'); return; }
        const code = require('./vendor/qrcode.js')(0, 'M'); code.addData(list[index].url); code.make();
        reply(200, 'image/svg+xml', code.createSvgTag({ cellSize: 5, margin: 20, scalable: true })); return;
      }
      const route = decodeURIComponent(url.pathname).slice(1) || '管理后台.html';
      const file = path.resolve(root, route), relative = path.relative(root, file);
      const parts = relative.split(path.sep), extension = path.extname(file);
      const folderAllowed = parts.length === 1 || ['assets', 'vendor', 'proposals', 'validation-screenshots', ...(!lan ? ['archive'] : [])].includes(parts[0]);
      if (relative.startsWith('..') || path.isAbsolute(relative) || parts.some(part => part.startsWith('.')) || !folderAllowed || !types[extension] || (lan && ['package.json', 'package-lock.json', 'approval-record.json', 'release-readiness.json'].includes(relative))) { reply(404, 'text/plain', 'Not found'); return; }
      const body = await fs.readFile(file); reply(200, types[extension], body);
    } catch (error) { reply(404, 'text/plain', 'Not found'); }
  });
  return server;
}
if (require.main === module) {
  const args = process.argv.slice(2), lan = args.includes('--lan');
  const port = Number(args.find(arg => !arg.startsWith('--')) || 60255);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new RangeError('预览端口必须在1024–65535之间');
  const server = createPreviewServer({ lan });
  server.on('error', error => { console.error(error.code === 'EADDRINUSE' ? '端口已占用，可以运行 node server.cjs 60257 --lan 换一个端口。' : '试玩服务未启动：' + error.message); process.exitCode = 1; });
  server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
    console.log('电脑试玩：http://127.0.0.1:' + port + '/game.html');
    if (lan) {
      console.log('手机扫码页：http://127.0.0.1:' + port + '/phone.html');
      for (const entry of addresses()) console.log('手机地址： http://' + entry.address + ':' + port + '/game.html?level=1');
      console.log('手机和电脑连接同一 Wi-Fi；保持服务运行。');
    }
  });
}
module.exports = { createPreviewServer };
