// Renders the game-style talent card. Shared by the test app and the public card page.
export const SPORT_EMOJI = { jump: '🏀', power: '🤼', core: '🤸', allround: '🏃' };

// a: athlete summary {name, age, gender, district, college, squats, situps, jump, r, overall, sport, when}
// L: labels {leg, core, jump, reps, cm, suggested, sport, male, female}
export function renderCard(el, a, L) {
  const tier = a.overall >= 80 ? '' : a.overall >= 65 ? 'silver' : 'bronze';
  el.className = 'pcard ' + tier;
  el.innerHTML = `
    <div class="pc-top"><div class="pc-ovr"><span class="ovr"></span><small>OVR</small></div><div class="pc-emoji"></div></div>
    <div class="pc-name"></div>
    <div class="pc-meta"></div>
    <div class="pc-stats">
      <div><small>${L.leg}</small><b class="s1"></b><span class="s1r"></span></div>
      <div><small>${L.core}</small><b class="s2"></b><span class="s2r"></span></div>
      <div><small>${L.jump}</small><b class="s3"></b><span class="s3r"></span></div>
    </div>
    <div class="pc-sport"><small>${L.suggested}</small><span class="sp"></span></div>
    <div class="pc-foot"><span>THIRAN · CODE-AI 7</span><span class="dt"></span></div>`;
  const set = (sel, v) => { el.querySelector(sel).textContent = v ?? '–'; };
  set('.ovr', a.overall);
  set('.pc-emoji', SPORT_EMOJI[a.sport] || '🏅');
  set('.pc-name', a.name);
  set('.pc-meta', [a.age, a.gender === 'F' ? L.female : L.male, a.college, a.district].filter(Boolean).join(' · '));
  set('.s1', a.r?.squats); set('.s1r', a.squats != null ? `${a.squats} ${L.reps}` : '');
  set('.s2', a.r?.situps); set('.s2r', a.situps != null ? `${a.situps} ${L.reps}` : '');
  set('.s3', a.r?.jump); set('.s3r', a.jump != null ? `${a.jump} ${L.cm}` : '');
  set('.sp', L.sport);
  set('.dt', new Date(a.when || Date.now()).toLocaleDateString());
}
