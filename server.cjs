'use strict';
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = __dirname;
const port = Number(process.argv[2] || 60255);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new RangeError('预览端口必须在1024–65535之间');
const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.json':'application/json','.md':'text/plain'};
http.createServer(async (req, res) => {
  try {
    const route = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) || '管理后台.html';
    const file = path.resolve(root, route);
    if (!file.startsWith(root + path.sep) || !types[path.extname(file)] || file.includes(path.sep + '.')) { res.writeHead(404); res.end(); return; }
    const body = await fs.readFile(file);
    res.writeHead(200, {'Content-Type': types[path.extname(file)] + '; charset=utf-8', 'Cache-Control': 'no-store'});
    res.end(body);
  } catch (error) { res.writeHead(404); res.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log('Preview: http://127.0.0.1:' + port + '/game.html'));
