// Thiran backend: zero-dependency Node.js HTTP server + SQLite (sql.js, vendored WASM).
// Serves the static apps (Vizhi + Thiran) and the Thiran REST API.
//   node server/server.js        → http://localhost:8000
// Env: PORT, THIRAN_DATA (db folder), THIRAN_SECRET, SCOUT_PASSWORD
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { rating, overall, suggestSport } from '../sports/logic.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA = path.resolve(process.env.THIRAN_DATA || path.join(ROOT, 'data'));
const PORT = Number(process.env.PORT) || 8000;
fs.mkdirSync(DATA, { recursive: true });

// ---------------------------------------------------------------- database
const require = createRequire(import.meta.url);
const initSqlJs = require('./vendor/sql-wasm.cjs');
const SQL = await initSqlJs({ locateFile: (f) => path.join(__dirname, 'vendor', f) });
const DB_FILE = path.join(DATA, 'thiran.db');
const db = fs.existsSync(DB_FILE) ? new SQL.Database(fs.readFileSync(DB_FILE)) : new SQL.Database();

db.run(`
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS athletes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL, age INTEGER, gender TEXT NOT NULL DEFAULT 'M' CHECK (gender IN ('M','F')),
  district TEXT, college TEXT, height_cm INTEGER,
  shortlisted INTEGER NOT NULL DEFAULT 0, scout_note TEXT,
  sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  athlete_id INTEGER NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  test TEXT NOT NULL CHECK (test IN ('squats','situps','jump')),
  value REAL NOT NULL, rejected INTEGER NOT NULL DEFAULT 0, form_pct INTEGER,
  rating INTEGER, flagged INTEGER NOT NULL DEFAULT 0, flag_reason TEXT,
  client_id TEXT UNIQUE, taken_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_results_athlete ON results(athlete_id);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL, name TEXT, role TEXT NOT NULL DEFAULT 'scout',
  salt TEXT NOT NULL, hash TEXT NOT NULL
);`);

function all(sql, params = []) {
  const st = db.prepare(sql);
  st.bind(params);
  const rows = [];
  while (st.step()) rows.push(st.getAsObject());
  st.free();
  return rows;
}
const get = (sql, params) => all(sql, params)[0];
let persistTimer;
function persist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, Buffer.from(db.export()));
    fs.renameSync(tmp, DB_FILE);
  }, 200);
}
function run(sql, params = []) {
  db.run(sql, params);
  const id = get('SELECT last_insert_rowid() AS id').id;
  persist();
  return id;
}

// ---------------------------------------------------------------- auth
const SECRET_FILE = path.join(DATA, 'secret.txt');
const SECRET = process.env.THIRAN_SECRET || (fs.existsSync(SECRET_FILE)
  ? fs.readFileSync(SECRET_FILE, 'utf8').trim()
  : (() => { const s = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(SECRET_FILE, s); return s; })());
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const b64u = (s) => Buffer.from(s).toString('base64url');
const sign = (data) => crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
function makeToken(user) {
  const body = b64u(JSON.stringify({ uid: user.id, name: user.name, exp: Date.now() + 12 * 3600e3 }));
  return `${body}.${sign(body)}`;
}
function readToken(req) {
  const m = /^Bearer (.+)\.(.+)$/.exec(req.headers.authorization || '');
  if (!m) return null;
  const expected = sign(m[1]);
  if (expected.length !== m[2].length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(m[2]))) return null;
  const p = JSON.parse(Buffer.from(m[1], 'base64url').toString());
  return p.exp > Date.now() ? p : null;
}
if (!get('SELECT id FROM users LIMIT 1')) {
  const pw = process.env.SCOUT_PASSWORD || 'thiran@2026';
  const salt = crypto.randomBytes(16).toString('hex');
  run('INSERT INTO users (username, name, role, salt, hash) VALUES (?,?,?,?,?)', ['scout', 'District Sports Officer', 'scout', salt, hashPw(pw, salt)]);
  console.log(`Created scout login → username: scout  password: ${process.env.SCOUT_PASSWORD ? '(from SCOUT_PASSWORD)' : pw}`);
}

// ---------------------------------------------------------------- domain
const LIMITS = { squats: { max: 60, flag: 40 }, situps: { max: 60, flag: 35 }, jump: { max: 120, flag: 75 } };
const athleteKey = (a) => [a.name, a.college, a.district].map((s) => String(s || '').trim().toLowerCase()).join('|');
const clean = (s, n = 80) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);

const BEST_SQL = `
  SELECT a.*,
    MAX(CASE WHEN r.test='squats' THEN r.value END) AS squats,
    MAX(CASE WHEN r.test='situps' THEN r.value END) AS situps,
    MAX(CASE WHEN r.test='jump'   THEN r.value END) AS jump,
    COUNT(r.id) AS tests, MAX(r.created_at) AS last_test
  FROM athletes a LEFT JOIN results r ON r.athlete_id = a.id AND r.flagged = 0`;

function summarize(row) {
  const r = { squats: rating('squats', row.squats, row.gender), situps: rating('situps', row.situps, row.gender), jump: rating('jump', row.jump, row.gender) };
  return {
    id: row.id, name: row.name, age: row.age, gender: row.gender, district: row.district, college: row.college,
    heightCm: row.height_cm, squats: row.squats, situps: row.situps, jump: row.jump == null ? null : Math.round(row.jump),
    r, overall: overall(r), sport: suggestSport(r), tests: row.tests, lastTest: row.last_test,
    shortlisted: !!row.shortlisted, note: row.scout_note || '', sample: !!row.sample, when: row.created_at,
  };
}
const athleteSummary = (id) => { const row = get(`${BEST_SQL} WHERE a.id = ? GROUP BY a.id`, [id]); return row && summarize(row); };
const allSummaries = (where = '', params = []) => all(`${BEST_SQL} ${where} GROUP BY a.id`, params).map(summarize);

function upsertAthlete(b) {
  const a = {
    name: clean(b.name, 60) || 'Guest', college: clean(b.college), district: clean(b.district, 40),
    age: Math.max(5, Math.min(80, parseInt(b.age, 10) || 0)) || null,
    gender: b.gender === 'F' ? 'F' : 'M',
    height: Math.max(80, Math.min(230, parseInt(b.heightCm, 10) || 0)) || null,
  };
  const key = athleteKey(a);
  const existing = get('SELECT id FROM athletes WHERE key = ?', [key]);
  if (existing) {
    run('UPDATE athletes SET age = COALESCE(?, age), gender = ?, height_cm = COALESCE(?, height_cm) WHERE id = ?', [a.age, a.gender, a.height, existing.id]);
    return existing.id;
  }
  return run('INSERT INTO athletes (key, name, age, gender, district, college, height_cm, sample) VALUES (?,?,?,?,?,?,?,?)',
    [key, a.name, a.age, a.gender, a.district, a.college, a.height, b.sample ? 1 : 0]);
}

function addResult(b) {
  const test = b.test;
  if (!LIMITS[test]) throw httpError(400, 'test must be squats, situps or jump');
  const value = Number(b.value);
  if (!Number.isFinite(value) || value < 0 || value > LIMITS[test].max) throw httpError(400, `value out of range for ${test}`);
  const athlete = get('SELECT id, gender FROM athletes WHERE id = ?', [Number(b.athleteId)]);
  if (!athlete) throw httpError(404, 'athlete not found');
  const clientId = b.clientId ? clean(b.clientId, 64) : null;
  if (clientId) {
    const dup = get('SELECT id FROM results WHERE client_id = ?', [clientId]);
    if (dup) return { id: dup.id, duplicate: true }; // offline re-sync: idempotent
  }
  const rejected = Math.max(0, Math.min(500, parseInt(b.rejected, 10) || 0));
  // Server-side anti-cheat: the score is recomputed here and implausible results are flagged for a scout
  const reasons = [];
  if (value > LIMITS[test].flag) reasons.push('above plausible range, verify in person');
  if (test !== 'jump' && rejected > Math.max(5, value * 1.5)) reasons.push('many rejected reps');
  const id = run(`INSERT INTO results (athlete_id, test, value, rejected, form_pct, rating, flagged, flag_reason, client_id, taken_at)
                  VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [athlete.id, test, value, rejected, b.formPct == null ? null : Math.max(0, Math.min(100, parseInt(b.formPct, 10))),
      rating(test, value, athlete.gender), reasons.length ? 1 : 0, reasons.join('; ') || null, clientId, clean(b.takenAt, 40) || null]);
  return { id, flagged: reasons.length > 0, flagReason: reasons.join('; ') };
}

function leaderboardRows({ district, group = 'athlete', limit = 100 }) {
  let rows = allSummaries(district ? 'WHERE a.district = ?' : '', district ? [district] : []).filter((a) => a.overall != null);
  rows.sort((a, b) => b.overall - a.overall);
  if (group === 'athlete') return rows.slice(0, limit);
  const key = group === 'college' ? 'college' : 'district';
  const m = new Map();
  rows.forEach((a) => { if (!m.has(a[key])) m.set(a[key], []); m.get(a[key]).push(a); });
  return [...m.entries()].map(([k, g]) => ({
    k, n: g.length, avg: Math.round(g.reduce((s, x) => s + x.overall, 0) / g.length), best: { id: g[0].id, name: g[0].name, overall: g[0].overall },
  })).sort((a, b) => b.avg - a.avg).slice(0, limit);
}

// ---------------------------------------------------------------- seed
if (!get('SELECT id FROM athletes LIMIT 1')) {
  const S = [['Karthik S', 'M', 'Madurai', 'Govt HSS Melur'], ['Priya M', 'F', 'Coimbatore', 'PSG College'], ['Ajith R', 'M', 'Tirunelveli', "St. Xavier's College"],
    ['Divya K', 'F', 'Chennai', 'Crescent Institute'], ['Mohamed A', 'M', 'Chengalpattu', 'Crescent Institute'], ['Lakshmi P', 'F', 'Thanjavur', 'Govt GHSS Thanjavur'],
    ['Vignesh T', 'M', 'Salem', 'Govt Arts College'], ['Sneha R', 'F', 'Madurai', 'Lady Doak College'], ['Prakash V', 'M', 'Chennai', 'Loyola College'],
    ['Anitha J', 'F', 'Kanyakumari', 'Govt HSS Nagercoil'], ['Surya N', 'M', 'Dindigul', 'Govt HSS Palani'], ['Meena L', 'F', 'Tiruchirappalli', 'Holy Cross College']];
  S.forEach(([name, gender, district, college], i) => {
    const id = upsertAthlete({ name, gender, district, college, age: 15 + (i % 7), heightCm: gender === 'F' ? 158 + (i % 8) : 168 + (i % 10), sample: true });
    addResult({ athleteId: id, test: 'squats', value: 12 + ((i * 7) % 20), rejected: i % 4, formPct: 70 + ((i * 11) % 31) });
    addResult({ athleteId: id, test: 'situps', value: 8 + ((i * 5) % 18), rejected: i % 3, formPct: 100 });
    addResult({ athleteId: id, test: 'jump', value: (gender === 'F' ? 22 : 30) + ((i * 9) % 28), rejected: i % 2 });
  });
  console.log(`Seeded ${S.length} sample athletes`);
}

// ---------------------------------------------------------------- http
function httpError(status, message) { const e = new Error(message); e.status = status; return e; }
function send(res, status, body, headers = {}) {
  const isStr = typeof body === 'string';
  res.writeHead(status, { 'Content-Type': isStr ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', ...headers });
  res.end(isStr ? body : JSON.stringify(body));
}
function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 64 * 1024) { reject(httpError(413, 'body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); } catch { reject(httpError(400, 'invalid JSON')); } });
    req.on('error', reject);
  });
}
const loginAttempts = new Map();
const needAuth = (fn) => (req, res, m, q) => { const u = readToken(req); if (!u) throw httpError(401, 'login required'); req.user = u; return fn(req, res, m, q); };

const routes = [
  ['GET', /^\/api\/health$/, () => ({ ok: true, service: 'thiran', athletes: get('SELECT COUNT(*) n FROM athletes').n, time: new Date().toISOString() })],

  ['POST', /^\/api\/athletes$/, async (req) => { const id = upsertAthlete(await readJson(req)); return { athlete: athleteSummary(id) }; }],

  ['GET', /^\/api\/athletes\/(\d+)$/, (req, res, m) => {
    const a = athleteSummary(Number(m[1]));
    if (!a) throw httpError(404, 'athlete not found');
    const { note, ...pub } = a; // scout notes are private
    return { athlete: pub };
  }],

  ['POST', /^\/api\/results$/, async (req) => {
    const b = await readJson(req);
    const r = addResult(b);
    return { result: r, athlete: athleteSummary(Number(b.athleteId)) };
  }],

  ['GET', /^\/api\/leaderboard$/, (req, res, m, q) => ({
    group: q.get('group') || 'athlete',
    districts: all('SELECT DISTINCT district FROM athletes WHERE district IS NOT NULL ORDER BY district').map((r) => r.district),
    rows: leaderboardRows({ district: q.get('district') || '', group: q.get('group') || 'athlete', limit: Math.min(500, Number(q.get('limit')) || 100) })
      .map(({ note, ...x }) => x),
  })],

  ['POST', /^\/api\/auth\/login$/, async (req) => {
    const ip = req.socket.remoteAddress;
    const att = (loginAttempts.get(ip) || []).filter((t) => Date.now() - t < 60000);
    if (att.length >= 8) throw httpError(429, 'too many attempts, wait a minute');
    att.push(Date.now()); loginAttempts.set(ip, att);
    const { username, password } = await readJson(req);
    const u = get('SELECT * FROM users WHERE username = ?', [clean(username, 40)]);
    if (!u || hashPw(String(password || ''), u.salt) !== u.hash) throw httpError(401, 'wrong username or password');
    return { token: makeToken(u), user: { name: u.name, role: u.role, username: u.username } };
  }],

  ['GET', /^\/api\/scout\/stats$/, needAuth(() => {
    const athletes = allSummaries();
    const rated = athletes.filter((a) => a.overall != null);
    const byDistrict = {};
    rated.forEach((a) => { const d = (byDistrict[a.district] ||= { district: a.district, athletes: 0, sum: 0 }); d.athletes++; d.sum += a.overall; });
    const bySport = {};
    rated.forEach((a) => { if (a.sport) bySport[a.sport] = (bySport[a.sport] || 0) + 1; });
    return {
      totals: {
        athletes: athletes.length, tests: get('SELECT COUNT(*) n FROM results').n,
        districts: Object.keys(byDistrict).length, shortlisted: athletes.filter((a) => a.shortlisted).length,
        flagged: get('SELECT COUNT(*) n FROM results WHERE flagged = 1').n,
      },
      byDistrict: Object.values(byDistrict).map((d) => ({ district: d.district, athletes: d.athletes, avg: Math.round(d.sum / d.athletes) })).sort((a, b) => b.avg - a.avg),
      bySport,
      recent: all(`SELECT r.id, r.test, r.value, r.rating, r.flagged, r.created_at, a.id AS athlete_id, a.name, a.district
                   FROM results r JOIN athletes a ON a.id = r.athlete_id ORDER BY r.id DESC LIMIT 12`),
      flagged: all(`SELECT r.id, r.test, r.value, r.flag_reason, r.created_at, a.id AS athlete_id, a.name, a.district
                    FROM results r JOIN athletes a ON a.id = r.athlete_id WHERE r.flagged = 1 ORDER BY r.id DESC LIMIT 20`),
    };
  })],

  ['GET', /^\/api\/scout\/athletes$/, needAuth((req, res, m, q) => {
    let rows = allSummaries();
    const d = q.get('district'), g = q.get('gender'), s = (q.get('q') || '').toLowerCase();
    const minAge = Number(q.get('minAge')) || 0, maxAge = Number(q.get('maxAge')) || 200;
    rows = rows.filter((a) => (!d || a.district === d) && (!g || a.gender === g) && (!s || `${a.name} ${a.college}`.toLowerCase().includes(s))
      && (a.age == null || (a.age >= minAge && a.age <= maxAge)) && (q.get('shortlisted') !== '1' || a.shortlisted));
    rows.sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1));
    return { rows };
  })],

  ['GET', /^\/api\/scout\/athletes\/(\d+)$/, needAuth((req, res, m) => {
    const a = athleteSummary(Number(m[1]));
    if (!a) throw httpError(404, 'athlete not found');
    return { athlete: a, history: all('SELECT id, test, value, rejected, form_pct, rating, flagged, flag_reason, created_at FROM results WHERE athlete_id = ? ORDER BY id DESC', [a.id]) };
  })],

  ['POST', /^\/api\/scout\/athletes\/(\d+)\/shortlist$/, needAuth(async (req, res, m) => {
    const b = await readJson(req);
    const id = Number(m[1]);
    if (!get('SELECT id FROM athletes WHERE id = ?', [id])) throw httpError(404, 'athlete not found');
    run('UPDATE athletes SET shortlisted = ?, scout_note = COALESCE(?, scout_note) WHERE id = ?', [b.shortlisted ? 1 : 0, b.note == null ? null : clean(b.note, 500), id]);
    return { athlete: athleteSummary(id) };
  })],

  ['POST', /^\/api\/scout\/results\/(\d+)\/verify$/, needAuth(async (req, res, m) => {
    const b = await readJson(req);
    run('UPDATE results SET flagged = ?, flag_reason = CASE WHEN ? THEN flag_reason ELSE NULL END WHERE id = ?', [b.approve ? 0 : 1, b.approve ? 0 : 1, Number(m[1])]);
    return { ok: true };
  })],

  ['GET', /^\/api\/scout\/export\.csv$/, needAuth((req, res) => {
    const cell = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const head = ['id', 'name', 'age', 'gender', 'district', 'college', 'squats', 'situps', 'jump_cm', 'overall', 'suggested_sport', 'shortlisted', 'note'];
    const rows = allSummaries().sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1))
      .map((a) => [a.id, a.name, a.age, a.gender, a.district, a.college, a.squats, a.situps, a.jump, a.overall, a.sport, a.shortlisted ? 'yes' : '', a.note].map(cell).join(','));
    send(res, 200, [head.join(','), ...rows].join('\n'), { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="thiran-athletes.csv"' });
    return undefined;
  })],
];

// ---------------------------------------------------------------- static files
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8',
  '.task': 'application/octet-stream', '.tflite': 'application/octet-stream',
};
const PUBLIC_TOP = new Set(['', 'index.html', 'drowsiness', 'sports', 'shared']);
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname).replace(/^\/+/, '');
  if (!PUBLIC_TOP.has(rel.split('/')[0])) return send(res, 404, 'Not found');
  let file = path.resolve(ROOT, rel);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return send(res, 403, 'Forbidden');
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!pathname.endsWith('/')) { res.writeHead(301, { Location: pathname + '/' }); return res.end(); }
    file = path.join(file, 'index.html');
  }
  if (!fs.existsSync(file)) return send(res, 404, 'Not found');
  const ext = path.extname(file);
  const big = ['.wasm', '.task', '.tflite'].includes(ext);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': big ? 'public, max-age=86400' : 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
      for (const [method, re, fn] of routes) {
        const m = re.exec(url.pathname);
        if (m && method === req.method) {
          const out = await fn(req, res, m, url.searchParams);
          if (out !== undefined) send(res, 200, out);
          return;
        }
      }
      throw httpError(404, 'no such endpoint');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw httpError(405, 'method not allowed');
    serveStatic(req, res, url.pathname);
  } catch (e) {
    if (!e.status) console.error(e);
    if (!res.headersSent) send(res, e.status || 500, { error: e.status ? e.message : 'server error' });
  }
});
server.listen(PORT, () => {
  console.log(`Thiran server on http://localhost:${PORT}  (DB: ${DB_FILE})`);
  console.log(`  Home  http://localhost:${PORT}/   ·  Thiran  /sports/  ·  Scout dashboard  /sports/scout.html  ·  Vizhi  /drowsiness/`);
});
const shutdown = () => { clearTimeout(persistTimer); fs.writeFileSync(DB_FILE, Buffer.from(db.export())); process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
