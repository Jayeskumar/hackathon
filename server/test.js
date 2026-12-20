// API smoke test: starts the server on a temp DB, exercises every endpoint, exits non-zero on failure.
//   npm test
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'thiran-'));
const PORT = 8800 + Math.floor(Math.random() * 100);
const B = `http://127.0.0.1:${PORT}`;
const srv = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'server.js')], {
  env: { ...process.env, PORT: String(PORT), THIRAN_DATA: dir, SCOUT_PASSWORD: 'test-pw' }, stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((r, j) => { srv.stdout.on('data', (d) => /Thiran server/.test(d) && r()); setTimeout(() => j(new Error('server did not start')), 15000); });

const call = async (method, p, body, token) => {
  const res = await fetch(B + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json, headers: res.headers };
};
let pass = 0;
const ok = (name, cond) => { assert.ok(cond, name); pass++; console.log('  ✓', name); };

try {
  const h = await call('GET', '/api/health');
  ok('health', h.status === 200 && h.json.ok && h.json.athletes >= 10);

  const a = await call('POST', '/api/athletes', { name: 'Test Runner', age: 17, gender: 'F', district: 'Chennai', college: 'Test School', heightCm: 160 });
  ok('create athlete', a.status === 200 && a.json.athlete.id > 0);
  const id = a.json.athlete.id;
  const a2 = await call('POST', '/api/athletes', { name: ' test runner ', district: 'chennai', college: 'TEST SCHOOL', gender: 'F' });
  ok('same athlete is not duplicated', a2.json.athlete.id === id);

  const r1 = await call('POST', '/api/results', { athleteId: id, test: 'squats', value: 22, rejected: 2, formPct: 90, clientId: 'abc-1' });
  ok('submit result', r1.status === 200 && r1.json.athlete.squats === 22 && r1.json.athlete.r.squats > 0);
  const r1b = await call('POST', '/api/results', { athleteId: id, test: 'squats', value: 22, clientId: 'abc-1' });
  ok('offline re-sync is idempotent', r1b.json.result.duplicate === true);
  const r2 = await call('POST', '/api/results', { athleteId: id, test: 'jump', value: 95 });
  ok('implausible jump is flagged', r2.json.result.flagged === true && r2.json.athlete.jump == null);
  const bad = await call('POST', '/api/results', { athleteId: id, test: 'squats', value: 999 });
  ok('out-of-range value rejected', bad.status === 400);
  const bad2 = await call('POST', '/api/results', { athleteId: id, test: 'pushups', value: 5 });
  ok('unknown test rejected', bad2.status === 400);

  const pub = await call('GET', `/api/athletes/${id}`);
  ok('public athlete card hides scout note', pub.status === 200 && !('note' in pub.json.athlete) && pub.json.athlete.overall > 0);

  const lb = await call('GET', '/api/leaderboard');
  ok('leaderboard sorted', lb.json.rows.length > 5 && lb.json.rows[0].overall >= lb.json.rows[1].overall);
  const lbd = await call('GET', '/api/leaderboard?group=district&district=Chennai');
  ok('leaderboard by district + filter', lbd.json.rows.length === 1 && lbd.json.rows[0].k === 'Chennai');

  ok('scout API needs login', (await call('GET', '/api/scout/stats')).status === 401);
  ok('wrong password rejected', (await call('POST', '/api/auth/login', { username: 'scout', password: 'nope' })).status === 401);
  const forged = await call('GET', '/api/scout/stats', null, 'eyJ1aWQiOjF9.forged');
  ok('forged token rejected', forged.status === 401);
  const login = await call('POST', '/api/auth/login', { username: 'scout', password: 'test-pw' });
  ok('scout login', login.status === 200 && login.json.token);
  const T = login.json.token;

  const st = await call('GET', '/api/scout/stats', null, T);
  ok('scout stats', st.status === 200 && st.json.totals.flagged >= 1 && st.json.byDistrict.length > 3);
  const sh = await call('POST', `/api/scout/athletes/${id}/shortlist`, { shortlisted: true, note: 'Invite to district trials' }, T);
  ok('shortlist with note', sh.json.athlete.shortlisted && sh.json.athlete.note.includes('trials'));
  const list = await call('GET', '/api/scout/athletes?shortlisted=1', null, T);
  ok('filter shortlisted', list.json.rows.length === 1 && list.json.rows[0].id === id);
  const det = await call('GET', `/api/scout/athletes/${id}`, null, T);
  ok('athlete history', det.json.history.length === 2);
  const flaggedId = det.json.history.find((x) => x.flagged).id;
  await call('POST', `/api/scout/results/${flaggedId}/verify`, { approve: true }, T);
  const after = await call('GET', `/api/athletes/${id}`);
  ok('scout approves a flagged result', after.json.athlete.jump === 95);
  const csv = await call('GET', '/api/scout/export.csv', null, T);
  ok('CSV export', csv.headers.get('content-type').startsWith('text/csv') && csv.json.split('\n').length > 10);

  ok('static app served', (await fetch(`${B}/sports/`)).status === 200);
  ok('wasm served with MIME', (await fetch(`${B}/shared/vendor/wasm/vision_wasm_internal.wasm`, { method: 'HEAD' })).headers.get('content-type') === 'application/wasm');
  ok('server source not exposed', (await fetch(`${B}/server/server.js`)).status === 404 && (await fetch(`${B}/data/thiran.db`)).status === 404);
  ok('path traversal blocked', [403, 404].includes((await fetch(`${B}/sports/..%2f..%2fserver/server.js`)).status));

  console.log(`\nAll ${pass} API checks passed`);
} catch (e) {
  console.error('\nFAILED:', e.message);
  process.exitCode = 1;
} finally {
  srv.kill('SIGTERM');
  setTimeout(() => fs.rmSync(dir, { recursive: true, force: true }), 300);
}
