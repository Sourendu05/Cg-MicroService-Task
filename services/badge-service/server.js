// badge-service - awards achievement badges
// Plain Node.js (no npm packages needed). Data lives in memory, so it resets when the pod restarts.
const http = require('http');
const NAME = 'badge-service';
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

const RULES = [
  { id: 'first-focus', name: 'First Focus', description: 'Finish your first session', test: (s) => s.sessions >= 1 },
  { id: 'on-fire', name: 'On Fire', description: '3-day streak', test: (s) => s.streak >= 3 },
  { id: 'century', name: 'Century Club', description: '100 focus minutes in total', test: (s) => s.totalMinutes >= 100 },
  { id: 'marathoner', name: 'Marathoner', description: '10 sessions finished', test: (s) => s.sessions >= 10 },
  { id: 'level-5', name: 'Level 5', description: 'Reach level 5', test: (s) => s.level >= 5 },
];
const owned = {};
route('POST', '/badges/evaluate', async ({ body }) => {
  if (!body.user) return [400, { error: 'user is required' }];
  const have = (owned[body.user] = owned[body.user] || []);
  const newBadges = [];
  for (const r of RULES) {
    if (!have.some((b) => b.id === r.id) && r.test(body)) {
      const b = { id: r.id, name: r.name, description: r.description };
      have.push(b);
      newBadges.push(b);
    }
  }
  return [200, { user: body.user, newBadges, badges: have }];
});
route('GET', '/badges/:user', async ({ params }) => [200, { user: params[0], badges: owned[params[0]] || [] }]);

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
