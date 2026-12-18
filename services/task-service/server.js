// task-service - to-do list for each player
// Plain Node.js (no npm packages needed). Data lives in memory, so it resets when the pod restarts.
const http = require('http');
const NAME = 'task-service';
const PORT = process.env.PORT || 3000;

const send = (res, code, data) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
};
const readBody = (req) => new Promise((resolve) => {
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch (e) { resolve({}); } });
});
// Call another microservice. "base" is its address, e.g. http://xp-service
// Gives up after 5 seconds, and fails loudly if the other service answers with an error.
const call = async (base, p, method = 'GET', data) => {
  const r = await fetch(base + p, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(5000),
  }).catch(() => { throw new Error('cannot reach ' + base); });
  if (!r.ok) throw new Error(base + p + ' answered ' + r.status);
  return r.json();
};
const routes = [];
const route = (method, pattern, handler) =>
  routes.push({ method, re: new RegExp('^' + pattern.replace(/:\w+/g, '([^/]+)') + '$'), handler });

route('GET', '/health', async () => [200, { status: 'ok', service: NAME }]);

// ---------- service logic ----------

const tasks = [];
let nextId = 1;
route('GET', '/tasks', async ({ query }) => {
  const user = query.get('user');
  return [200, tasks.filter((t) => !user || t.user === user)];
});
route('POST', '/tasks', async ({ body }) => {
  if (!body.user || !body.title) return [400, { error: 'user and title are required' }];
  const t = { id: nextId++, user: body.user, title: String(body.title).slice(0, 80), done: false };
  tasks.push(t);
  return [201, t];
});
route('POST', '/tasks/:id/done', async ({ params }) => {
  const t = tasks.find((x) => x.id === Number(params[0]));
  if (!t) return [404, { error: 'no such task' }];
  t.done = true;
  return [200, t];
});

// ---------- tiny HTTP server ----------
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = u.pathname.match(r.re);
    if (!m) continue;
    try {
      const body = req.method === 'GET' ? {} : await readBody(req);
      const [code, data] = await r.handler({ params: m.slice(1).map(decodeURIComponent), query: u.searchParams, body });
      return send(res, code, data);
    } catch (e) {
      console.error(NAME, 'error:', e.message);
      return send(res, 502, { error: e.message });
    }
  }
  send(res, 404, { error: 'not found' });
}).listen(PORT, () => console.log(NAME + ' listening on ' + PORT));
