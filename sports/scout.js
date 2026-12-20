// Scout dashboard: login, district analytics, shortlist, anti-cheat review, CSV export.
import { api, checkServer, setToken, hasToken, API_BASE } from './api.js';
import { SPORT_EMOJI } from './card.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SPORT_NAME = { jump: 'Basketball · Volleyball · High jump', power: 'Kabaddi · Wrestling · Weightlifting', core: 'Gymnastics · Swimming · Hockey', allround: 'Athletics · Football' };
const TEST_ICON = { squats: '🦵', situps: '🧘', jump: '⬆️' };
let refreshTimer;

function show(which) {
  for (const id of ['loginCard', 'offlineCard', 'dash']) $(id).hidden = id !== which;
  $('logoutBtn').hidden = which !== 'dash';
  $('liveTag').hidden = which !== 'dash';
}

async function start() {
  if (!(await checkServer())) return show('offlineCard');
  if (!hasToken()) return showLogin();
  try { await refresh(); show('dash'); refreshTimer = setInterval(() => refresh().catch(onErr), 8000); }
  catch (e) { onErr(e); }
}
function showLogin() {
  show('loginCard');
  const h = location.hostname;
  $('demoHint').hidden = !(h === 'localhost' || h === '127.0.0.1' || /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(h));
  $('pass').focus();
}
function onErr(e) { if (e.status === 401) { setToken(''); clearInterval(refreshTimer); showLogin(); } else console.error(e); }

$('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  $('loginErr').textContent = '';
  try {
    const r = await api('/api/auth/login', { method: 'POST', body: { username: $('user').value, password: $('pass').value } });
    setToken(r.token);
    start();
  } catch (err) { $('loginErr').textContent = err.message; }
};
$('logoutBtn').onclick = () => { setToken(''); clearInterval(refreshTimer); showLogin(); };

// ---------- data ----------
function filterQuery() {
  const p = new URLSearchParams();
  if ($('fDist').value) p.set('district', $('fDist').value);
  if ($('fGender').value) p.set('gender', $('fGender').value);
  if ($('fMin').value) p.set('minAge', $('fMin').value);
  if ($('fMax').value) p.set('maxAge', $('fMax').value);
  if ($('fQ').value.trim()) p.set('q', $('fQ').value.trim());
  if ($('fShort').checked) p.set('shortlisted', '1');
  return p.toString();
}
async function refresh() {
  const [stats, list] = await Promise.all([api('/api/scout/stats'), api('/api/scout/athletes?' + filterQuery())]);
  renderStats(stats);
  renderRows(list.rows);
}
async function refreshRows() { try { renderRows((await api('/api/scout/athletes?' + filterQuery())).rows); } catch (e) { onErr(e); } }

function renderStats(s) {
  const k = s.totals;
  $('kpis').innerHTML = [
    ['Athletes tested', k.athletes], ['Tests recorded', k.tests], ['Districts', k.districts],
    ['Shortlisted', k.shortlisted, 'star'], ['Flagged results', k.flagged, k.flagged ? 'warn' : ''],
  ].map(([l, v, c]) => `<div class="kpi ${c || ''}"><small>${l}</small><b>${v}</b></div>`).join('');

  const maxAvg = Math.max(100, ...s.byDistrict.map((d) => d.avg));
  $('distBars').innerHTML = s.byDistrict.slice(0, 12).map((d) =>
    `<div class="bar"><span>${esc(d.district)}</span><div class="track"><div class="fill" style="width:${(d.avg / maxAvg) * 100}%"></div></div><span>${d.avg} · ${d.athletes}👤</span></div>`).join('') || '<p class="muted">No data yet</p>';
  const total = Object.values(s.bySport).reduce((a, b) => a + b, 0) || 1;
  $('sportBars').innerHTML = Object.entries(s.bySport).sort((a, b) => b[1] - a[1]).map(([sp, n]) =>
    `<div class="bar"><span>${SPORT_EMOJI[sp] || ''} ${sp}</span><div class="track"><div class="fill" style="width:${(n / total) * 100}%"></div></div><span>${n}</span></div>`).join('')
    + `<p class="muted" style="font-size:12px;margin:8px 0 0">${Object.keys(SPORT_NAME).map((k) => `${SPORT_EMOJI[k]} ${SPORT_NAME[k]}`).join('<br>')}</p>`;

  const sel = $('fDist').value;
  $('fDist').innerHTML = '<option value="">All districts</option>' + s.byDistrict.map((d) => d.district).sort().map((d) => `<option>${esc(d)}</option>`).join('');
  $('fDist').value = sel;

  $('flagged').innerHTML = s.flagged.map((f) => `
    <li><div><b>${esc(f.name)}</b> · ${TEST_ICON[f.test]} ${f.value}${f.test === 'jump' ? ' cm' : ''}<div class="muted">${esc(f.flag_reason || '')} · ${esc(f.district)}</div></div>
    <span><button class="btn small" data-approve="${f.id}">✓ Approve</button></span></li>`).join('') || '<li class="muted">Nothing flagged 👍</li>';
  $('recent').innerHTML = s.recent.map((r) => `
    <li><div><b>${esc(r.name)}</b> · ${TEST_ICON[r.test]} ${r.value}${r.test === 'jump' ? ' cm' : ''} ${r.flagged ? '<span class="flag">⚠</span>' : ''}<div class="muted">${esc(r.district)} · ${new Date(r.created_at + 'Z').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div></div>
    <b style="color:var(--gold)">${r.rating ?? ''}</b></li>`).join('');
}

function renderRows(rows) {
  $('rows').innerHTML = rows.map((a, i) => `
    <tr class="click" data-id="${a.id}">
      <td><span class="rank ${i < 3 ? 'r' + (i + 1) : ''}">${i + 1}</span></td>
      <td><button class="star-btn ${a.shortlisted ? 'on' : ''}" data-star="${a.id}" title="Shortlist">★</button></td>
      <td><b>${esc(a.name)}</b> <span class="muted">${a.gender}</span>${a.sample ? ' <span class="muted">(sample)</span>' : ''}</td>
      <td>${a.age ?? ''}</td><td>${esc(a.college)}</td><td>${esc(a.district)}</td>
      <td>${a.squats ?? '–'}</td><td>${a.situps ?? '–'}</td><td>${a.jump ?? '–'}</td>
      <td class="ovr">${a.overall ?? '–'}</td><td title="${esc(SPORT_NAME[a.sport] || '')}">${SPORT_EMOJI[a.sport] || ''}</td>
    </tr>`).join('') || '<tr><td colspan="11" class="muted">No athletes match these filters</td></tr>';
}

// ---------- interactions ----------
document.addEventListener('click', async (e) => {
  const star = e.target.closest('[data-star]');
  if (star) {
    e.stopPropagation();
    const on = !star.classList.contains('on');
    star.classList.toggle('on', on);
    try { await api(`/api/scout/athletes/${star.dataset.star}/shortlist`, { method: 'POST', body: { shortlisted: on } }); refresh(); } catch (err) { onErr(err); }
    return;
  }
  const ap = e.target.closest('[data-approve]');
  if (ap) {
    try { await api(`/api/scout/results/${ap.dataset.approve}/verify`, { method: 'POST', body: { approve: true } }); refresh(); } catch (err) { onErr(err); }
    return;
  }
  const row = e.target.closest('tr[data-id]');
  if (row) openDrawer(row.dataset.id);
  if (e.target.id === 'closeDrawer') $('drawer').hidden = true;
});

async function openDrawer(id) {
  try {
    const { athlete: a, history } = await api(`/api/scout/athletes/${id}`);
    const card = new URL('card.html', location.href); card.search = ''; card.searchParams.set('id', a.id); if (API_BASE) card.searchParams.set('api', API_BASE);
    $('drawer').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center"><h3>${esc(a.name)}</h3><button class="btn small" id="closeDrawer">✕</button></div>
      <p class="muted">${a.age ?? ''} · ${a.gender === 'F' ? 'Female' : 'Male'} · ${esc(a.college)} · ${esc(a.district)}${a.heightCm ? ` · ${a.heightCm} cm` : ''}</p>
      <div class="stats" style="margin:12px 0">
        <div><small>Overall</small><b style="color:var(--gold)">${a.overall ?? '–'}</b></div>
        <div><small>Sport</small><b>${SPORT_EMOJI[a.sport] || '–'}</b></div>
        <div><small>Tests</small><b>${history.length}</b></div>
      </div>
      <p>${esc(SPORT_NAME[a.sport] || '')}</p>
      <a class="btn small" href="${card}" target="_blank" rel="noopener">🪪 Open talent card</a>
      <h4>Scout note</h4>
      <textarea id="note" placeholder="e.g. Invite to district kabaddi trials">${esc(a.note)}</textarea>
      <button class="btn small ${a.shortlisted ? '' : 'gold'}" id="saveNote">${a.shortlisted ? 'Save note' : '★ Shortlist + save note'}</button>
      <h4>Test history</h4>
      <ul class="list">${history.map((h) => `<li><div>${TEST_ICON[h.test]} <b>${h.value}${h.test === 'jump' ? ' cm' : ''}</b> ${h.rejected ? `<span class="muted">(${h.rejected} rejected)</span>` : ''}
        ${h.flagged ? `<div class="flag">⚠ ${esc(h.flag_reason)}</div>` : ''}<div class="muted">${new Date(h.created_at + 'Z').toLocaleString()}</div></div><b style="color:var(--gold)">${h.rating ?? ''}</b></li>`).join('')}</ul>`;
    $('drawer').hidden = false;
    $('saveNote').onclick = async () => {
      await api(`/api/scout/athletes/${a.id}/shortlist`, { method: 'POST', body: { shortlisted: true, note: $('note').value } });
      $('drawer').hidden = true; refresh();
    };
  } catch (err) { onErr(err); }
}

for (const id of ['fDist', 'fGender', 'fShort']) $(id).onchange = refreshRows;
let qTimer;
for (const id of ['fQ', 'fMin', 'fMax']) $(id).oninput = () => { clearTimeout(qTimer); qTimer = setTimeout(refreshRows, 300); };

$('csvBtn').onclick = async () => {
  try {
    const csv = await api('/api/scout/export.csv');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'thiran-athletes.csv' });
    document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  } catch (e) { onErr(e); }
};

start();
