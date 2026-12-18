// focus-service - records focus sessions and triggers rewards (the "brain")
// Plain Node.js (no npm packages needed). Data lives in memory, so it resets when the pod restarts.
const http = require('http');
const NAME = 'focus-service';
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

const XP = process.env.XP_URL || 'http://xp-service';
const STREAK = process.env.STREAK_URL || 'http://streak-service';
const BADGE = process.env.BADGE_URL || 'http://badge-service';
const NOTIFY = process.env.NOTIFY_URL || 'http://notification-service';

const sessions = [];
const statsFor = (user) => {
  const mine = sessions.filter((s) => s.user === user);
  return { user, sessions: mine.length, totalMinutes: mine.reduce((a, s) => a + s.minutes, 0) };
};
route('GET', '/focus/stats/:user', async ({ params }) => [200, statsFor(params[0])]);

// Finishing a session sets off a chain of calls to other microservices.
route('POST', '/focus/complete', async ({ body }) => {
  const minutes = Number(body.minutes);
  if (!body.user || !(minutes >= 1 && minutes <= 180)) return [400, { error: 'user and minutes (1-180) are required' }];
  const points = minutes * 2;
  const xp = await call(XP, '/xp', 'POST', { user: body.user, points });
  const streak = await call(STREAK, '/streak/hit', 'POST', { user: body.user });
  // Only record the session once the points and streak were saved.
  sessions.push({ user: body.user, minutes, at: new Date().toISOString() });
  const stats = statsFor(body.user);
  const badges = await call(BADGE, '/badges/evaluate', 'POST', {
    user: body.user, sessions: stats.sessions, totalMinutes: stats.totalMinutes, streak: streak.current, level: xp.level,
  });
  await call(NOTIFY, '/notifications', 'POST', { user: body.user, message: 'Focused ' + minutes + ' min: +' + points + ' XP (level ' + xp.level + ')' });
  for (const b of badges.newBadges) {
    await call(NOTIFY, '/notifications', 'POST', { user: body.user, message: 'New badge unlocked: ' + b.name });
  }
  return [201, { minutes, points, xp, streak, newBadges: badges.newBadges }];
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
