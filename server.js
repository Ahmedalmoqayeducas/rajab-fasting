'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const webpush = require('web-push');
const { Store } = require('./lib/store');
const { METHODS, localParts, dueEvents, prayerTimesAbs } = require('./lib/schedule');

const PORT = +process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@example.com';

const daysFile = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'days.json'), 'utf8'));
const DAYS = daysFile.days;
const DAY_IDS = new Set(DAYS.map((d) => d.date));
const store = new Store(DATA_DIR);

// ---- VAPID keys (generated once, then kept in data/) ---------------------
let vapid = null;
try { vapid = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'vapid.json'), 'utf8')); } catch {}
if (!vapid) {
  vapid = webpush.generateVAPIDKeys();
  fs.writeFileSync(path.join(DATA_DIR, 'vapid.json'), JSON.stringify(vapid));
  console.log('Generated new VAPID keys in data/vapid.json');
}
webpush.setVapidDetails(VAPID_SUBJECT, vapid.publicKey, vapid.privateKey);

// ---- helpers --------------------------------------------------------------
const ID_RE = /^[A-Za-z0-9_-]{16,64}$/;
const STATUS = { fast: 'f', no: 'n', excuse: 'e' };

function validTz(tz) {
  if (typeof tz !== 'string' || tz.length > 64) return false;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
}
function cleanSubscription(s) {
  if (!s || typeof s !== 'object') return null;
  const { endpoint, keys } = s;
  if (typeof endpoint !== 'string' || !/^https:\/\//.test(endpoint) || endpoint.length > 1000) return null;
  if (!keys || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string') return null;
  if (keys.p256dh.length > 200 || keys.auth.length > 100) return null;
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}
function cleanPrefs(p) {
  const out = {};
  if (!p || typeof p !== 'object') return out;
  for (const k of ['eve', 'suhoor', 'iftar', 'ask', 'quran', 'adhkar']) if (typeof p[k] === 'boolean') out[k] = p[k];
  for (const k of ['quranTime', 'adhkarTime']) if (typeof p[k] === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(p[k])) out[k] = p[k];
  return out;
}

// ---- rate limit (per IP, in memory) ----------------------------------------
const buckets = new Map();
function limited(ip, max) {
  const now = Date.now();
  let b = buckets.get(ip);
  if (!b || b.reset < now) { b = { n: 0, reset: now + 60000 }; buckets.set(ip, b); }
  return ++b.n > max;
}
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k); }, 60000).unref();

function clientIp(req) {
  if (TRUST_PROXY) {
    const x = req.headers['x-forwarded-for'];
    if (x) return String(x).split(',')[0].trim();
  }
  return req.socket.remoteAddress || '?';
}

// ---- anonymous adhkar leaderboard ---------------------------------------------------
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const dayShift = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
let boardCache = { t: 0 };
function boards() {
  if (Date.now() - boardCache.t < 5000) return boardCache;
  const perDate = {}, month = new Map();
  for (const [date, m] of Object.entries(store.adhkar)) {
    perDate[date] = Object.values(m).filter((v) => v > 0).sort((a, b) => b - a);
    for (const [id, v] of Object.entries(m)) month.set(id, (month.get(id) || 0) + v);
  }
  boardCache = { t: Date.now(), perDate, month, monthSorted: [...month.values()].sort((a, b) => b - a) };
  return boardCache;
}
function standing(sorted, mine) {
  const participants = sorted.length;
  const top = participants ? sorted[0] : 0;
  let rank = null;
  if (mine > 0) { rank = 1; for (const v of sorted) { if (v > mine) rank++; else break; } }
  return { rank, participants, top, mine };
}

// ---- API ---------------------------------------------------------------------
function json(res, code, obj, extra) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 10_000) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

const lastTest = new Map();

async function handleApi(req, res, url) {
  const ip = clientIp(req);
  if (limited(ip, req.method === 'POST' ? 120 : 120)) return json(res, 429, { error: 'rate' });

  if (req.method === 'GET' && url.pathname === '/api/config') return json(res, 200, { vapidPublicKey: vapid.publicKey });

  if (req.method === 'GET' && url.pathname === '/api/stats') {
    const counts = {};
    for (const id of DAY_IDS) counts[id] = store.counts[id] || 0;
    return json(res, 200, { counts }, { 'Cache-Control': 'public, max-age=10' });
  }

  if (req.method !== 'POST') return json(res, 404, { error: 'not found' });
  let b;
  try { b = await readBody(req); } catch { return json(res, 400, { error: 'bad body' }); }
  if (!ID_RE.test(b.deviceId || '')) return json(res, 400, { error: 'deviceId' });

  if (url.pathname === '/api/vote') {
    const s = STATUS[b.status];
    if (!s || !DAY_IDS.has(b.day)) return json(res, 400, { error: 'vote' });
    // no votes for days that are more than ~2 days in the future (UTC)
    const limit = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    if (b.day > limit) return json(res, 400, { error: 'future' });
    store.vote(b.day, b.deviceId, s);
    return json(res, 200, { ok: true, count: store.counts[b.day] || 0 });
  }

  if (url.pathname === '/api/adhkar') {
    const total = b.total;
    if (typeof b.date !== 'string' || !DATE_RE.test(b.date) || b.date < '2026-12-01' || b.date > dayShift(2) || b.date < dayShift(-8)) return json(res, 400, { error: 'date' });
    if (!Number.isInteger(total) || total < 0 || total > 200000) return json(res, 400, { error: 'total' });
    store.setAdhkar(b.date, b.deviceId, total);
    boardCache.t = 0;
    return json(res, 200, { ok: true });
  }

  if (url.pathname === '/api/board') {
    if (typeof b.date !== 'string' || !DATE_RE.test(b.date) || b.date < '2026-12-01' || b.date > dayShift(2)) return json(res, 400, { error: 'date' });
    const bd = boards();
    const mineToday = (store.adhkar[b.date] && store.adhkar[b.date][b.deviceId]) || 0;
    let mineMonth = 0;
    for (const m of Object.values(store.adhkar)) mineMonth += m[b.deviceId] || 0;
    return json(res, 200, { today: standing(bd.perDate[b.date] || [], mineToday), month: standing(bd.monthSorted, mineMonth) });
  }

  if (url.pathname === '/api/times') {
    // POST (not GET) so the approximate location never lands in a URL / access log
    const lat = +b.lat, lon = +b.lon;
    if (b.lat == null || b.lon == null || !(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) return json(res, 400, { error: 'location' });
    const dates = Array.isArray(b.dates) ? b.dates.slice(0, 3) : [];
    const times = {};
    for (const d of dates) {
      if (typeof d !== 'string' || !/^20(2[6-9])-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d))) return json(res, 400, { error: 'date' });
      try { times[d] = prayerTimesAbs(Math.round(lat * 100) / 100, Math.round(lon * 100) / 100, d, 'mwl'); } catch { return json(res, 400, { error: 'date' }); }
    }
    return json(res, 200, { times });
  }

  if (url.pathname === '/api/device') {
    if (b.subscription === null) { store.removeDevice(b.deviceId); return json(res, 200, { ok: true }); }
    const old = store.devices.get(b.deviceId);
    const sub = b.subscription === undefined ? old && old.sub : cleanSubscription(b.subscription);
    if (!sub) return json(res, b.subscription === undefined ? 200 : 400, b.subscription === undefined ? { ok: true, stored: false } : { error: 'subscription' });
    const lat = +b.lat, lon = +b.lon;
    if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) || b.lat == null || b.lon == null) return json(res, 400, { error: 'location' });
    if (!validTz(b.tz)) return json(res, 400, { error: 'tz' });
    const method = METHODS[b.method] ? b.method : 'mwl';
    const offset = [-1, 0, 1].includes(b.offset) ? b.offset : 0;
    store.setDevice(b.deviceId, {
      sub, lat, lon, tz: b.tz, method, offset,
      prefs: cleanPrefs(b.prefs),
      sent: (old && old.sent) || {},
      created: (old && old.created) || Date.now(),
    });
    return json(res, 200, { ok: true, stored: true });
  }

  if (url.pathname === '/api/test') {
    const dev = store.devices.get(b.deviceId);
    if (!dev) return json(res, 404, { error: 'no device' });
    if (Date.now() - (lastTest.get(b.deviceId) || 0) < 20000) return json(res, 429, { error: 'wait' });
    lastTest.set(b.deviceId, Date.now());
    const ok = await sendPush(b.deviceId, dev, { title: 'الإشعارات تعمل ✅', body: 'سيصلك التذكير في وقته إن شاء الله.', url: '/', tag: 'test' });
    return json(res, ok ? 200 : 502, { ok });
  }

  return json(res, 404, { error: 'not found' });
}

// ---- static files ----------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let p;
  try { p = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
    const ext = path.extname(file);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': p.startsWith('/icons/') ? 'public, max-age=604800' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': CSP,
      'Referrer-Policy': 'no-referrer',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch((e) => { console.error(e); if (!res.headersSent) json(res, 500, { error: 'server' }); });
  } else serveStatic(req, res, url);
});

// ---- push sending + scheduler ----------------------------------------------------
async function sendPush(id, dev, payload) {
  try {
    await webpush.sendNotification(dev.sub, JSON.stringify(payload), { TTL: 3600, urgency: 'high' });
    return true;
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) store.removeDevice(id); // subscription is gone
    else console.error('push failed', e.statusCode || e.message);
    return false;
  }
}

async function tick(nowMs = Date.now()) {
  const jobs = [];
  for (const [id, dev] of store.devices) {
    let due;
    try { due = dueEvents(dev, nowMs, DAYS); } catch (e) { console.error('schedule error', e.message); continue; }
    if (!due.length) continue;
    dev.sent = dev.sent || {};
    const todayLocal = localParts(new Date(nowMs), dev.tz).date;
    for (const ev of due) {
      dev.sent[ev.key] = 1; // mark first: at most once
      jobs.push(() => sendPush(id, dev, ev.payload));
    }
    // forget old markers
    const cutoff = shift(todayLocal, -4);
    for (const k of Object.keys(dev.sent)) if (k.split(':')[1] < cutoff) delete dev.sent[k];
    store.touch('devices.json');
  }
  for (let i = 0; i < jobs.length; i += 25) await Promise.all(jobs.slice(i, i + 25).map((j) => j()));
  if (jobs.length) console.log(new Date(nowMs).toISOString(), 'sent', jobs.length, 'notifications');
}
function shift(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function startScheduler() {
  const run = () => tick().catch((e) => console.error('tick failed', e));
  setTimeout(() => { run(); setInterval(run, 60000); }, 60000 - (Date.now() % 60000) + 2000);
}

if (require.main === module) {
  server.listen(PORT, HOST, () => console.log(`Rajab app on http://${HOST}:${PORT}  (devices: ${store.devices.size})`));
  startScheduler();
  const bye = () => { store.flush(); process.exit(0); };
  process.on('SIGINT', bye);
  process.on('SIGTERM', bye);
}

module.exports = { server, store, tick };
