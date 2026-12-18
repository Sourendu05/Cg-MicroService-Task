// api-gateway - the single front door. Routes /api/<name>/... to the right microservice.
const http = require('http');
const PORT = process.env.PORT || 3000;
const T = {
  users: process.env.USER_URL || 'http://user-service',
  tasks: process.env.TASK_URL || 'http://task-service',
  mood: process.env.MOOD_URL || 'http://mood-service',
  focus: process.env.FOCUS_URL || 'http://focus-service',
  xp: process.env.XP_URL || 'http://xp-service',
  streak: process.env.STREAK_URL || 'http://streak-service',
  badges: process.env.BADGE_URL || 'http://badge-service',
  quote: process.env.QUOTE_URL || 'http://quote-service',
  notifications: process.env.NOTIFY_URL || 'http://notification-service',
  leaderboard: process.env.LEADERBOARD_URL || 'http://leaderboard-service',
  analytics: process.env.ANALYTICS_URL || 'http://analytics-service',
};
const send = (res, code, data) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(typeof data === 'string' ? data : JSON.stringify(data));
};
const readRaw = (req) => new Promise((resolve) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => resolve(Buffer.concat(chunks).toString()));
});

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/health') return send(res, 200, { status: 'ok', service: 'api-gateway' });

  // /api/services -> ask every service for its /health (used by the "system status" panel)
  if (u.pathname === '/api/services') {
    const result = {};
    await Promise.all(Object.entries(T).map(async ([name, base]) => {
      try {
        const r = await fetch(base + '/health', { signal: AbortSignal.timeout(2000) });
        result[name] = r.ok ? 'up' : 'down';
      } catch (e) { result[name] = 'down'; }
    }));
    return send(res, 200, result);
  }

  const m = u.pathname.match(/^\/api\/([^/]+)(\/.*)?$/);
  if (!m || !T[m[1]]) return send(res, 404, { error: 'unknown route' });
  try {
    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readRaw(req);
    const r = await fetch(T[m[1]] + '/' + m[1] + (m[2] || '') + u.search, {
      method: req.method, headers: { 'Content-Type': 'application/json' }, body: body || undefined,
      signal: AbortSignal.timeout(10000),
    });
    send(res, r.status, await r.text());
  } catch (e) {
    console.error('gateway error:', e.message);
    send(res, 502, { error: 'service unreachable: ' + e.message });
  }
}).listen(PORT, () => console.log('api-gateway listening on ' + PORT));
