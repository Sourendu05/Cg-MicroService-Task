// analytics-service - combines data from many services into one summary
// Plain Node.js (no npm packages needed). Data lives in memory, so it resets when the pod restarts.
const http = require('http');
const NAME = 'analytics-service';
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

const FOCUS = process.env.FOCUS_URL || 'http://focus-service';
const XP = process.env.XP_URL || 'http://xp-service';
const STREAK = process.env.STREAK_URL || 'http://streak-service';
const BADGE = process.env.BADGE_URL || 'http://badge-service';
const TASK = process.env.TASK_URL || 'http://task-service';
const MOOD = process.env.MOOD_URL || 'http://mood-service';

route('GET', '/analytics/:user', async ({ params }) => {
  const u = encodeURIComponent(params[0]);
  const [focus, xp, streak, badges, tasks, mood] = await Promise.all([
    call(FOCUS, '/focus/stats/' + u), call(XP, '/xp/' + u), call(STREAK, '/streak/' + u),
    call(BADGE, '/badges/' + u), call(TASK, '/tasks?user=' + u), call(MOOD, '/mood/' + u),
  ]);
  return [200, {
    user: params[0], focus, xp, streak, mood, badges: badges.badges,
    tasks: { total: tasks.length, done: tasks.filter((t) => t.done).length },
  }];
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
