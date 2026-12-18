// frontend - serves the web page and forwards /api/* calls to the api-gateway.
// The browser only ever talks to THIS service, so we never need to know the gateway's public address.
const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = process.env.PORT || 3000;
const GATEWAY = process.env.GATEWAY_URL || 'http://api-gateway';
const page = fs.readFileSync(path.join(__dirname, 'public', 'index.html'));

const readRaw = (req) => new Promise((resolve) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => resolve(Buffer.concat(chunks).toString()));
});

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"status":"ok","service":"frontend"}'); }
  if (u.pathname.startsWith('/api/')) {
    try {
      const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readRaw(req);
      const r = await fetch(GATEWAY + u.pathname + u.search, {
        method: req.method, headers: { 'Content-Type': 'application/json' }, body: body || undefined,
        signal: AbortSignal.timeout(10000),
      });
      res.writeHead(r.status, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(await r.text());
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'gateway unreachable: ' + e.message }));
    }
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(page);
}).listen(PORT, () => console.log('frontend listening on ' + PORT));
