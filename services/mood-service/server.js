// mood-service - stores mood and suggests how long to focus
// Plain Node.js (no npm packages needed). Data lives in memory, so it resets when the pod restarts.
const http = require('http');
const NAME = 'mood-service';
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

const moods = {};
const MINUTES = { 1: 10, 2: 15, 3: 25, 4: 35, 5: 45 };
const TIPS = {
  1: 'Rough day? A tiny 10-minute sprint still counts.',
  2: 'Low energy. Keep it short and gentle.',
  3: 'Balanced. Classic 25-minute Pomodoro.',
  4: 'Feeling good. Stretch to 35 minutes.',
  5: 'Peak energy! Go for a 45-minute deep dive.',
};
const view = (user) => {
  const mood = moods[user] || 3;
  return { user, mood, suggestedMinutes: MINUTES[mood], tip: TIPS[mood] };
};
route('POST', '/mood', async ({ body }) => {
  const mood = Number(body.mood);
  if (!body.user || !(mood >= 1 && mood <= 5)) return [400, { error: 'user and mood (1-5) are required' }];
  moods[body.user] = mood;
  return [200, view(body.user)];
});
route('GET', '/mood/:user', async ({ params }) => [200, view(params[0])]);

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
