// Thiran API client with offline-first sync.
// The API base defaults to the same origin (when served by `node server/server.js`).
// Point a static copy (e.g. GitHub Pages) at a hosted backend with ?api=https://your-server.example
const qp = new URLSearchParams(location.search).get('api');
if (qp !== null) { if (qp) localStorage.setItem('thiran.api', qp.replace(/\/$/, '')); else localStorage.removeItem('thiran.api'); }
export const API_BASE = localStorage.getItem('thiran.api') || '';

let token = sessionStorage.getItem('thiran.token') || '';
export const setToken = (t) => { token = t || ''; t ? sessionStorage.setItem('thiran.token', t) : sessionStorage.removeItem('thiran.token'); };
export const hasToken = () => !!token;

export async function api(path, { method = 'GET', body, timeout = 8000 } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(API_BASE + path, {
      method, signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('json') ? await res.json() : await res.text();
    if (!res.ok) { const e = new Error(data?.error || `HTTP ${res.status}`); e.status = res.status; throw e; }
    return data;
  } finally { clearTimeout(timer); }
}

let online = null;
export async function checkServer() {
  try { const h = await api('/api/health', { timeout: 3000 }); online = !!h?.ok; } catch { online = false; }
  return online;
}
export const isOnline = () => online;

// ---------- offline queue ----------
const QKEY = 'thiran.queue', IDKEY = 'thiran.ids';
const loadQ = () => JSON.parse(localStorage.getItem(QKEY) || '[]');
const saveQ = (q) => localStorage.setItem(QKEY, JSON.stringify(q));
const ids = () => JSON.parse(localStorage.getItem(IDKEY) || '{}');
export const athleteKey = (a) => [a.name, a.college, a.district].map((s) => String(s || '').trim().toLowerCase()).join('|');
export const serverIdFor = (a) => ids()[athleteKey(a)] || null;
export const pending = () => loadQ().length;

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
export function enqueueResult(athlete, result) {
  const q = loadQ();
  q.push({ athlete, result: { ...result, clientId: uuid(), takenAt: new Date().toISOString() } });
  saveQ(q);
}

let flushing = false;
// Upload queued results. Returns the latest server summary for the last athlete synced.
export async function flush(onProgress) {
  if (flushing) return null;
  flushing = true;
  let last = null;
  try {
    let q = loadQ();
    while (q.length) {
      const item = q[0];
      const map = ids();
      const key = athleteKey(item.athlete);
      if (!map[key]) {
        const { athlete } = await api('/api/athletes', { method: 'POST', body: item.athlete });
        map[key] = athlete.id;
        localStorage.setItem(IDKEY, JSON.stringify(map));
      }
      try {
        last = await api('/api/results', { method: 'POST', body: { ...item.result, athleteId: map[key] } });
      } catch (e) {
        if (e.status === 404) { delete map[key]; localStorage.setItem(IDKEY, JSON.stringify(map)); continue; } // server DB was reset
        if (e.status === 400) { /* invalid, drop it */ } else throw e;
      }
      q = loadQ(); q.shift(); saveQ(q);
      onProgress?.(q.length, last);
    }
    online = true;
  } catch { online = false; }
  finally { flushing = false; }
  return last;
}

export async function registerAthlete(a) {
  const { athlete } = await api('/api/athletes', { method: 'POST', body: a });
  const map = ids(); map[athleteKey(a)] = athlete.id; localStorage.setItem(IDKEY, JSON.stringify(map));
  return athlete;
}
