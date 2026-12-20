// Thiran — offline sports talent assessment (CODE-AI 7, topic 01).
// MediaPipe Pose Landmarker runs in the browser; reps are counted from 3D joint angles.
import { FilesetResolver, PoseLandmarker, DrawingUtils } from '../shared/vendor/vision_bundle.mjs';
import { RepCounter, JumpMeter, angle, leanFromVertical, rating, overall, suggestSport } from './logic.js';
import { api, checkServer, isOnline, enqueueResult, flush, pending, serverIdFor, registerAthlete, API_BASE } from './api.js';
import { renderCard } from './card.js';

// ---------- i18n ----------
const T = {
  en: {
    tagline: 'AI sports talent test · runs offline', tabTest: 'Test', tabBoard: 'Leaderboard',
    tSquats: 'Squats', tSitups: 'Sit-ups', tJump: 'Vertical jump', t30: '30 s', t30side: '30 s · side view', t3tries: 'best of 3',
    practice: 'Practice', testing: '● TEST', valid: 'valid', rejected: 'rejected',
    phTitle: 'Stand 2–3 m from the camera, full body visible', phSub: 'Pose AI runs on this device. No coach, internet or API key needed.',
    startCam: 'Start camera', startTest: 'Start 30 s test', startJump: 'Start jump test (3 tries)', useVideo: 'Use video file', showCard: 'Talent card',
    athlete: 'Athlete', name: 'Name', age: 'Age', gender: 'Gender', male: 'Male', female: 'Female', district: 'District',
    college: 'School / college', height: 'Height (cm)', live: 'Live', kneeAngle: 'Knee angle', hipAngle: 'Hip angle', hipRise: 'Hip rise',
    form: 'Form', visible: 'Body', results: 'This athlete', overall: 'Overall', events: 'Events',
    boardTitle: 'Leaderboard', boardSub: 'Find talent by district and college.',
    byAthlete: 'Athletes', byCollege: 'Colleges', byDistrict: 'Districts', seed: 'Add sample athletes', clear: 'Clear',
    save: 'Save to leaderboard', close: 'Close', allDistricts: 'All districts',
    ok: 'OK', notVisible: 'Not visible',
    fbStepBack: '↔ Step back: show your full body', fbSide: '↔ Turn sideways: show shoulder, hip and knee',
    fbLower: '↓ Go lower', fbDepth: '✓ Good depth, stand up', fbHalf: '✗ Half squat, not counted', fbHalfSit: '✗ Half sit-up, not counted',
    fbChest: 'Keep your chest up', fbUp: '↑ Come up higher', fbStand: 'Stand still to calibrate…', fbJumpReady: 'Ready! Jump as high as you can',
    fbFakeJump: '✗ Feet did not leave the ground', fbGo: 'GO!', fbDone: 'Time! Test complete',
    hintSquats: 'Face the camera. Feet shoulder-width apart, squat until thighs are level with knees. Half squats are rejected.',
    hintSitups: 'Lie down sideways to the camera with knees bent. Come up until your chest nears your knees.',
    hintJump: 'Enter your height first. Stand still, then jump straight up. Best of 3 counts.',
    evCam: 'Camera started', evTestStart: 'Test started', evValid: 'Rep', evRejected: 'Rejected', evJump: 'Jump', evDone: 'Test complete',
    evSaved: 'Saved to leaderboard', reps: 'reps', cm: 'cm',
    sportJump: 'Basketball · Volleyball · High jump', sportPower: 'Kabaddi · Wrestling · Weightlifting',
    sportCore: 'Gymnastics · Swimming · Hockey', sportAll: 'Athletics (sprints) · Football',
    suggested: 'SUGGESTED SPORT', leg: 'LEG', core: 'CORE', jump: 'JUMP', noTests: 'Complete at least one test to get a card.',
    thRank: '#', thName: 'Athlete', thCollege: 'College', thDistrict: 'District', thAthletes: 'Athletes', thBest: 'Top athlete',
    thAvg: 'Avg overall', thSport: 'Sport', loading: 'Loading AI model…', ready: 'AI ready ✓ (offline)', camErr: 'Camera not available: ',
    indicative: 'Indicative score from a 30 s AI test',
    syncOnline: 'Synced to server', syncPending: 'waiting to upload', syncLocal: 'Offline · saved on device', scout: 'Scout login',
    share: 'Copy share link', copied: 'Link copied ✓', boardServer: 'Live from server: all devices', boardLocal: 'This device only (server offline)',
    evSynced: 'Uploaded to server', evQueued: 'Saved offline, will upload when online', evFlag: 'Flagged for scout review',
  },
  ta: {
    tagline: 'AI விளையாட்டுத் திறன் சோதனை · இணையம் தேவையில்லை', tabTest: 'சோதனை', tabBoard: 'தரவரிசை',
    tSquats: 'ஸ்குவாட்', tSitups: 'சிட்-அப்', tJump: 'செங்குத்துத் தாவல்', t30: '30 வி', t30side: '30 வி · பக்கவாட்டு', t3tries: '3 முயற்சியில் சிறந்தது',
    practice: 'பயிற்சி', testing: '● சோதனை', valid: 'சரி', rejected: 'நிராகரிப்பு',
    phTitle: 'கேமராவிலிருந்து 2–3 மீ தள்ளி, முழு உடலும் தெரியும்படி நில்லுங்கள்', phSub: 'AI இந்த சாதனத்திலேயே இயங்குகிறது. பயிற்சியாளர், இணையம் தேவையில்லை.',
    startCam: 'கேமரா தொடங்கு', startTest: '30 வி சோதனை தொடங்கு', startJump: 'தாவல் சோதனை (3 முயற்சி)', useVideo: 'வீடியோ கோப்பு', showCard: 'திறன் அட்டை',
    athlete: 'வீரர்', name: 'பெயர்', age: 'வயது', gender: 'பாலினம்', male: 'ஆண்', female: 'பெண்', district: 'மாவட்டம்',
    college: 'பள்ளி / கல்லூரி', height: 'உயரம் (செமீ)', live: 'நேரலை', kneeAngle: 'முழங்கால் கோணம்', hipAngle: 'இடுப்பு கோணம்', hipRise: 'இடுப்பு உயர்வு',
    form: 'நிலை', visible: 'உடல்', results: 'இந்த வீரர்', overall: 'மொத்தம்', events: 'நிகழ்வுகள்',
    boardTitle: 'தரவரிசை', boardSub: 'மாவட்டம், கல்லூரி வாரியாகத் திறமையைக் கண்டறியுங்கள்.',
    byAthlete: 'வீரர்கள்', byCollege: 'கல்லூரிகள்', byDistrict: 'மாவட்டங்கள்', seed: 'மாதிரி வீரர்கள் சேர்', clear: 'அழி',
    save: 'தரவரிசையில் சேமி', close: 'மூடு', allDistricts: 'அனைத்து மாவட்டங்கள்',
    ok: 'சரி', notVisible: 'தெரியவில்லை',
    fbStepBack: '↔ பின்னால் செல்லுங்கள்: முழு உடலும் தெரிய வேண்டும்', fbSide: '↔ பக்கவாட்டில் திரும்புங்கள்',
    fbLower: '↓ இன்னும் கீழே', fbDepth: '✓ சரியான ஆழம், எழுந்திருங்கள்', fbHalf: '✗ அரை ஸ்குவாட், கணக்கில் இல்லை', fbHalfSit: '✗ அரை சிட்-அப், கணக்கில் இல்லை',
    fbChest: 'மார்பை நிமிர்த்துங்கள்', fbUp: '↑ இன்னும் மேலே', fbStand: 'அசையாமல் நில்லுங்கள்…', fbJumpReady: 'தயார்! முடிந்தவரை உயரம் தாவுங்கள்',
    fbFakeJump: '✗ கால்கள் தரையை விட்டு எழவில்லை', fbGo: 'தொடங்கு!', fbDone: 'நேரம் முடிந்தது!',
    hintSquats: 'கேமராவை நோக்கி நில்லுங்கள். தொடை முழங்கால் அளவுக்கு வரும்வரை அமருங்கள். அரை ஸ்குவாட் நிராகரிக்கப்படும்.',
    hintSitups: 'கேமராவுக்குப் பக்கவாட்டில், முழங்கால் மடித்துப் படுங்கள். மார்பு முழங்காலை நெருங்கும்வரை எழுங்கள்.',
    hintJump: 'முதலில் உயரத்தை உள்ளிடுங்கள். அசையாமல் நின்று, நேராக மேலே தாவுங்கள்.',
    evCam: 'கேமரா தொடங்கியது', evTestStart: 'சோதனை தொடங்கியது', evValid: 'எண்ணிக்கை', evRejected: 'நிராகரிப்பு', evJump: 'தாவல்', evDone: 'சோதனை முடிந்தது',
    evSaved: 'தரவரிசையில் சேமிக்கப்பட்டது', reps: 'முறை', cm: 'செமீ',
    sportJump: 'கூடைப்பந்து · கைப்பந்து · உயரம் தாண்டுதல்', sportPower: 'கபடி · மல்யுத்தம் · பளு தூக்குதல்',
    sportCore: 'ஜிம்னாஸ்டிக்ஸ் · நீச்சல் · ஹாக்கி', sportAll: 'தடகளம் (ஓட்டம்) · கால்பந்து',
    suggested: 'பரிந்துரைக்கப்படும் விளையாட்டு', leg: 'கால்', core: 'வயிறு', jump: 'தாவல்', noTests: 'அட்டை பெற குறைந்தது ஒரு சோதனையை முடியுங்கள்.',
    thRank: '#', thName: 'வீரர்', thCollege: 'கல்லூரி', thDistrict: 'மாவட்டம்', thAthletes: 'வீரர்கள்', thBest: 'சிறந்த வீரர்',
    thAvg: 'சராசரி', thSport: 'விளையாட்டு', loading: 'AI மாடல் ஏற்றப்படுகிறது…', ready: 'AI தயார் ✓ (இணையம் இல்லாமல்)', camErr: 'கேமரா கிடைக்கவில்லை: ',
    indicative: '30 வினாடி AI சோதனையின் தோராய மதிப்பெண்',
    syncOnline: 'சர்வருடன் ஒத்திசைந்தது', syncPending: 'பதிவேற்றக் காத்திருக்கிறது', syncLocal: 'இணையம் இல்லை · சாதனத்தில் சேமிப்பு', scout: 'தேர்வாளர் உள்நுழைவு',
    share: 'பகிர்வு இணைப்பை நகலெடு', copied: 'இணைப்பு நகலெடுக்கப்பட்டது ✓', boardServer: 'சர்வரிலிருந்து நேரலை: அனைத்து சாதனங்கள்', boardLocal: 'இந்த சாதனம் மட்டும் (சர்வர் இல்லை)',
    evSynced: 'சர்வரில் பதிவேற்றப்பட்டது', evQueued: 'சாதனத்தில் சேமிக்கப்பட்டது, இணையம் வந்ததும் பதிவேற்றும்', evFlag: 'தேர்வாளர் சரிபார்ப்புக்குக் குறிக்கப்பட்டது',
  },
};
let lang = localStorage.getItem('thiran.lang') || 'en';
const t = (k) => T[lang][k] ?? T.en[k] ?? k;
const SPORTS = { jump: ['🏀', 'sportJump'], power: ['🤼', 'sportPower'], core: ['🤸', 'sportCore'], allround: ['🏃', 'sportAll'] };
const DISTRICTS = ['Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri', 'Dindigul', 'Erode', 'Kallakurichi', 'Kancheepuram', 'Kanyakumari', 'Karur', 'Krishnagiri', 'Madurai', 'Mayiladuthurai', 'Nagapattinam', 'Namakkal', 'Nilgiris', 'Perambalur', 'Pudukkottai', 'Ramanathapuram', 'Ranipet', 'Salem', 'Sivaganga', 'Tenkasi', 'Thanjavur', 'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli', 'Tirupathur', 'Tiruppur', 'Tiruvallur', 'Tiruvannamalai', 'Tiruvarur', 'Vellore', 'Viluppuram', 'Virudhunagar'];

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const video = $('video'), overlay = $('overlay'), ctx = overlay.getContext('2d'), stage = $('stage');

// ---------- Pose indices ----------
const NOSE = 0, LSH = 11, RSH = 12, LHIP = 23, RHIP = 24, LKNEE = 25, RKNEE = 26, LANK = 27, RANK = 28;
const NEED = {
  squats: [LSH, RSH, LHIP, RHIP, LKNEE, RKNEE, LANK, RANK],
  situps: null, // one side is enough, checked separately
  jump: [NOSE, LHIP, RHIP, LANK, RANK],
};

// ---------- State ----------
let pose, drawer, running = false, rafId = 0, lastVideoTime = -1;
let testType = 'squats';
let session = null; // { type, endsAt } while a timed test runs
let fpsN = 0, fpsT = performance.now();
const counters = {
  squats: new RepCounter({ rest: 155, attempt: 140, target: 100 }),
  situps: new RepCounter({ rest: 115, attempt: 105, target: 70 }),
};
let jump = new JumpMeter({ heightCm: 168 });
let results = { squats: null, situps: null, jump: null }, rejects = { squats: 0, situps: 0, jump: 0 }, formPct = {};

// ---------- Audio / speech ----------
let audioCtx;
function ensureAudio() { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); }
function beep(freq = 880, dur = 0.12, type = 'sine', vol = 0.35) {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t0 = audioCtx.currentTime;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(audioCtx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
let voices = [];
if ('speechSynthesis' in window) { voices = speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => (voices = speechSynthesis.getVoices()); }
function say(text, enText) {
  if (!('speechSynthesis' in window)) return;
  let v = null, l = 'en-IN';
  if (lang === 'ta') { v = voices.find((x) => x.lang?.toLowerCase().startsWith('ta')); if (v) l = 'ta-IN'; else text = enText ?? text; }
  if (!v) v = voices.find((x) => x.lang?.toLowerCase().startsWith('en-in')) || voices.find((x) => x.lang?.toLowerCase().startsWith('en'));
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = l; if (v) u.voice = v; u.rate = 1.15;
  speechSynthesis.speak(u);
}

// ---------- UI helpers ----------
function log(cls, msg) {
  const li = document.createElement('li');
  li.innerHTML = `<time>${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time><span class="${cls}"></span>`;
  li.lastChild.textContent = msg;
  $('log').prepend(li);
  while ($('log').children.length > 60) $('log').lastChild.remove();
}
let fbTimer, fbSticky = null;
function feedback(key, cls = '', ms = 1200) {
  const el = $('feedback');
  el.textContent = t(key); el.className = 'feedback ' + cls; el.hidden = false;
  clearTimeout(fbTimer);
  if (ms) fbTimer = setTimeout(() => { el.hidden = true; fbSticky = null; }, ms);
}
function sticky(key, cls = 'info') { if (fbSticky === key) return; fbSticky = key; feedback(key, cls, 0); }
function unsticky(key) { if (fbSticky && (!key || fbSticky === key)) { fbSticky = null; $('feedback').hidden = true; } }
function bumpCount(n) { const c = $('count'); c.textContent = n; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }

// ---------- Model ----------
async function loadModel() {
  const fileset = await FilesetResolver.forVisionTasks('../shared/vendor/wasm');
  const mk = (delegate) => PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: './models/pose_landmarker_lite.task', delegate },
    runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  try { pose = await mk('GPU'); } catch (e) { console.warn('GPU failed, CPU fallback', e); pose = await mk('CPU'); }
  drawer = new DrawingUtils(ctx);
}

// ---------- Per-frame ----------
const vis = (lm, ids) => ids.every((i) => (lm[i].visibility ?? 1) > 0.5 && lm[i].y > -0.02 && lm[i].y < 1.02 && lm[i].x > -0.02 && lm[i].x < 1.02);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2 });

function processPose(res, now) {
  const lm = res.landmarks?.[0], wl = res.worldLandmarks?.[0];
  if (!lm || !wl) { $('vVisible').textContent = t('notVisible'); sticky('fbStepBack'); return { lm: null }; }
  const W = video.videoWidth, H = video.videoHeight;

  if (testType === 'squats') {
    if (!vis(lm, NEED.squats)) { $('vVisible').textContent = t('notVisible'); sticky('fbStepBack'); return { lm, bad: true }; }
    unsticky('fbStepBack');
    const kL = angle(wl[LHIP], wl[LKNEE], wl[LANK]), kR = angle(wl[RHIP], wl[RKNEE], wl[RANK]);
    const knee = (kL + kR) / 2;
    const lean = leanFromVertical(mid(wl[LSH], wl[RSH]), mid(wl[LHIP], wl[RHIP]));
    const c = counters.squats;
    const ev = c.update(knee, now, lean > 50);
    handleRep(ev, 'squats', 'fbHalf');
    if (c.state === 'moving') {
      if (c.min > c.target) sticky('fbLower', 'info'); else sticky('fbDepth', 'good');
      if (lean > 50) sticky('fbChest', '');
    } else unsticky();
    showLive(c.a, c.depth(), c.formPct());
    return { lm, good: c.state === 'moving' && c.min <= c.target };
  }

  if (testType === 'situps') {
    const sides = [[LSH, LHIP, LKNEE], [RSH, RHIP, RKNEE]];
    const score = (s) => s.reduce((a, i) => a + (lm[i].visibility ?? 0), 0);
    const side = score(sides[0]) >= score(sides[1]) ? sides[0] : sides[1];
    if (!vis(lm, side)) { $('vVisible').textContent = t('notVisible'); sticky('fbSide'); return { lm, bad: true }; }
    unsticky('fbSide');
    const hip = angle(wl[side[0]], wl[side[1]], wl[side[2]]);
    const c = counters.situps;
    const ev = c.update(hip, now, false);
    handleRep(ev, 'situps', 'fbHalfSit');
    if (c.state === 'moving' && c.min > c.target) sticky('fbUp', 'info'); else if (c.state === 'moving') sticky('fbDepth', 'good'); else unsticky();
    showLive(c.a, c.depth(), c.formPct());
    return { lm, good: c.state === 'moving' && c.min <= c.target };
  }

  // jump
  if (!vis(lm, NEED.jump)) { $('vVisible').textContent = t('notVisible'); sticky('fbStepBack'); return { lm, bad: true }; }
  unsticky('fbStepBack');
  const hipY = ((lm[LHIP].y + lm[RHIP].y) / 2) * H, ankleY = ((lm[LANK].y + lm[RANK].y) / 2) * H, noseY = lm[NOSE].y * H;
  const ev = jump.update({ hipY, ankleY, noseY }, now);
  if (jump.state === 'calib') sticky('fbStand', 'info');
  if (ev?.type === 'ready') { unsticky(); feedback('fbJumpReady', 'good', 1500); beep(660); }
  if (ev?.type === 'jump') {
    beep(1320, 0.15); bumpCount(Math.round(ev.cm));
    log('g', `${t('evJump')} ${ev.cm.toFixed(0)} ${t('cm')}`);
    say(`${Math.round(ev.cm)}`, `${Math.round(ev.cm)} centimetres`);
    if (session?.type === 'jump' && jump.attempts.length >= 3) finishTest();
  }
  if (ev?.type === 'rejected') {
    rejects.jump++; $('rejCount').textContent = jump.rejected;
    beep(180, 0.3, 'sawtooth', 0.25); feedback('fbFakeJump', 'bad', 1600); log('r', `${t('evRejected')}: ${t('fbFakeJump')}`);
  }
  const rise = jump.base ? Math.max(0, (jump.base.hipY - hipY) / (jump.base.body / (jump.heightCm * 0.89))) : 0;
  $('vAngle').textContent = `${rise.toFixed(0)} ${t('cm')}`;
  $('gaugeFill').style.height = `${Math.min(100, (rise / 60) * 100)}%`;
  $('vVisible').textContent = t('ok');
  $('vForm').textContent = jump.best ? `${jump.best.toFixed(0)} ${t('cm')}` : '—';
  return { lm, good: jump.state === 'air' };
}

function handleRep(ev, type, halfKey) {
  if (!ev) return;
  const c = counters[type];
  if (ev.type === 'valid') {
    bumpCount(c.valid); beep(ev.goodForm ? 1175 : 880, 0.12);
    say(String(c.valid));
    log('g', `${t('evValid')} ${c.valid} · ${Math.round(ev.min)}°${ev.goodForm ? '' : ' · ' + t('fbChest')}`);
  } else {
    $('rejCount').textContent = c.rejected; beep(180, 0.3, 'sawtooth', 0.25);
    feedback(halfKey, 'bad', 1400);
    log('r', `${t('evRejected')} · ${Math.round(ev.min)}°`);
  }
}

function showLive(a, depth, form) {
  $('vAngle').textContent = a == null ? '—' : `${Math.round(a)}°`;
  $('vForm').textContent = `${form}%`;
  $('vVisible').textContent = t('ok');
  $('gaugeFill').style.height = `${Math.round(depth * 100)}%`;
}

function draw(info) {
  if (overlay.width !== video.videoWidth) { overlay.width = video.videoWidth; overlay.height = video.videoHeight; }
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  if (!info?.lm) return;
  const color = info.bad ? 'rgba(239,68,68,.9)' : info.good ? '#22c55e' : '#a78bfa';
  drawer.drawConnectors(info.lm, PoseLandmarker.POSE_CONNECTIONS, { color, lineWidth: 5 });
  drawer.drawLandmarks(info.lm, { color: '#fff', fillColor: color, radius: 4, lineWidth: 1 });
}

function loop() {
  if (!running) return;
  const now = performance.now();
  if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const res = pose.detectForVideo(video, now);
    draw(processPose(res, now));
    fpsN++;
    if (now - fpsT > 1000) { $('fps').textContent = `${Math.round(fpsN * 1000 / (now - fpsT))} fps · on-device`; fpsN = 0; fpsT = now; }
  }
  if (session?.endsAt) {
    const left = Math.max(0, Math.ceil((session.endsAt - Date.now()) / 1000));
    $('timer').textContent = left; $('timer').classList.toggle('low', left <= 5);
    if (left <= 0) finishTest();
  }
  rafId = requestAnimationFrame(loop);
}

// ---------- Tests ----------
function resetCounterUI() {
  $('count').textContent = '0'; $('rejCount').textContent = '0'; $('gaugeFill').style.height = '0';
}
function selectTest(type) {
  if (session) return;
  testType = type;
  document.querySelectorAll('.test').forEach((b) => b.classList.toggle('active', b.dataset.test === type));
  counters.squats.reset(); counters.situps.reset();
  jump = new JumpMeter({ heightCm: +$('aHeight').value || 168 });
  resetCounterUI(); unsticky();
  $('angleLabel').textContent = t({ squats: 'kneeAngle', situps: 'hipAngle', jump: 'hipRise' }[type]);
  $('hint').textContent = t({ squats: 'hintSquats', situps: 'hintSitups', jump: 'hintJump' }[type]);
  $('testBtn').textContent = t(type === 'jump' ? 'startJump' : 'startTest');
}
async function startTest() {
  if (!running || session) return;
  ensureAudio();
  $('testBtn').disabled = true;
  const cd = $('countdown'); cd.hidden = false;
  for (const n of [3, 2, 1]) { cd.textContent = n; beep(660, 0.15); say(String(n)); await new Promise((r) => setTimeout(r, 900)); }
  cd.textContent = t('fbGo'); beep(1320, 0.3); await new Promise((r) => setTimeout(r, 400)); cd.hidden = true;
  selectTest(testType);
  session = { type: testType, endsAt: testType === 'jump' ? Date.now() + 45000 : Date.now() + 30000 };
  $('timer').hidden = false;
  $('modePill').textContent = t('testing'); $('modePill').className = 'pill live';
  log('b', `${t('evTestStart')}: ${t({ squats: 'tSquats', situps: 'tSitups', jump: 'tJump' }[testType])}`);
}
function finishTest() {
  if (!session) return;
  const type = session.type; session = null;
  $('timer').hidden = true; $('modePill').textContent = t('practice'); $('modePill').className = 'pill';
  $('testBtn').disabled = false;
  if (type === 'jump') { results.jump = jump.best ? Math.round(jump.best) : 0; rejects.jump = jump.rejected; }
  else { results[type] = counters[type].valid; rejects[type] = counters[type].rejected; formPct[type] = counters[type].formPct(); }
  beep(988, 0.15); setTimeout(() => beep(1319, 0.3), 160);
  feedback('fbDone', 'good', 2500);
  const val = type === 'jump' ? `${results.jump} ${t('cm')}` : `${results[type]} ${t('reps')}`;
  log('y', `${t('evDone')}: ${val} (${rejects[type]} ${t('rejected')})`);
  say(type === 'jump' ? `${results.jump} centimetres` : `${results[type]}`);
  renderResults();
  submitResult(type);
}

// ---------- Server sync (offline-first) ----------
function athletePayload() {
  return { name: $('aName').value.trim() || 'Guest', age: +$('aAge').value, gender: $('aGender').value,
    district: $('aDistrict').value, college: $('aCollege').value.trim(), heightCm: +$('aHeight').value };
}
function updateSyncBadge() {
  const b = $('syncBadge'), n = pending();
  if (isOnline() && !n) { b.className = 'sync on'; b.textContent = '● ' + t('syncOnline'); }
  else if (n && isOnline() !== false) { b.className = 'sync wait'; b.textContent = `● ${n} ${t('syncPending')}`; }
  else { b.className = 'sync off'; b.textContent = '● ' + t('syncLocal') + (n ? ` (${n})` : ''); }
}
async function doFlush() {
  const last = await flush((left) => updateSyncBadge());
  updateSyncBadge();
  return last;
}
async function submitResult(type) {
  const value = results[type];
  enqueueResult(athletePayload(), { test: type, value, rejected: rejects[type], formPct: formPct[type] ?? null });
  updateSyncBadge();
  const last = await doFlush();
  if (last?.result) {
    log('b', t('evSynced'));
    if (last.result.flagged) log('r', `${t('evFlag')}: ${last.result.flagReason}`);
  } else log('y', t('evQueued'));
}

function ratings() {
  const g = $('aGender').value;
  return { squats: rating('squats', results.squats, g), situps: rating('situps', results.situps, g), jump: rating('jump', results.jump, g) };
}
function renderResults() {
  const r = ratings();
  $('rSquats').textContent = results.squats ?? '—'; $('gSquats').textContent = r.squats ?? '';
  $('rSitups').textContent = results.situps ?? '—'; $('gSitups').textContent = r.situps ?? '';
  $('rJump').textContent = results.jump != null ? `${results.jump} ${t('cm')}` : '—'; $('gJump').textContent = r.jump ?? '';
  $('bestSquats').textContent = results.squats ?? '—';
  $('bestSitups').textContent = results.situps ?? '—';
  $('bestJump').textContent = results.jump != null ? `${results.jump}cm` : '—';
  $('rOverall').textContent = overall(r) ?? '—';
  const sp = suggestSport(r);
  $('rSport').textContent = sp ? `${SPORTS[sp][0]} ${t(SPORTS[sp][1])}` : '';
}

// ---------- Talent card ----------
function _unusedCardHTML(a) {
  const tier = a.overall >= 80 ? '' : a.overall >= 65 ? 'silver' : 'bronze';
  const sp = SPORTS[a.sport] || ['🏅', 'sportAll'];
  const stat = (lbl, r, raw) => `<div><small>${t(lbl)}</small><b>${r ?? '–'}</b><span>${raw ?? ''}</span></div>`;
  return {
    tier,
    html: `
    <div class="pc-top"><div class="pc-ovr">${a.overall}<small>OVR</small></div><div class="pc-emoji">${sp[0]}</div></div>
    <div class="pc-name"></div>
    <div class="pc-meta"></div>
    <div class="pc-stats">
      ${stat('leg', a.r.squats, a.squats != null ? `${a.squats} ${t('reps')}` : '')}
      ${stat('core', a.r.situps, a.situps != null ? `${a.situps} ${t('reps')}` : '')}
      ${stat('jump', a.r.jump, a.jump != null ? `${a.jump} ${t('cm')}` : '')}
    </div>
    <div class="pc-sport"><small>${t('suggested')}</small>${t(sp[1])}</div>
    <div class="pc-foot"><span>THIRAN · CODE-AI 7</span><span>${new Date(a.when).toLocaleDateString()}</span></div>`,
  };
}
function currentAthlete() {
  const r = ratings();
  return {
    name: $('aName').value.trim() || 'Guest', age: +$('aAge').value, gender: $('aGender').value,
    district: $('aDistrict').value, college: $('aCollege').value.trim(),
    squats: results.squats, situps: results.situps, jump: results.jump, r, overall: overall(r), sport: suggestSport(r), when: Date.now(),
  };
}
const cardLabels = (a) => ({ leg: t('leg'), core: t('core'), jump: t('jump'), reps: t('reps'), cm: t('cm'), suggested: t('suggested'),
  sport: t((SPORTS[a.sport] || [0, 'sportAll'])[1]), male: t('male'), female: t('female') });
function shareUrl(id) {
  const u = new URL('card.html', location.href); u.search = '';
  u.searchParams.set('id', id); if (API_BASE) u.searchParams.set('api', API_BASE);
  return u.toString();
}
function openCard() {
  const a = currentAthlete();
  const pc = $('pcard');
  if (a.overall == null) { pc.className = 'pcard silver'; pc.innerHTML = `<div class="pc-name">${t('noTests')}</div>`; $('saveBtn').hidden = true; $('shareBtn').hidden = true; }
  else {
    renderCard(pc, a, cardLabels(a));
    $('saveBtn').hidden = false;
    const id = serverIdFor(athletePayload());
    $('shareBtn').hidden = !(isOnline() && id);
    $('shareBtn').textContent = t('share');
  }
  $('cardModal').hidden = false;
}
async function copyShare() {
  let id = serverIdFor(athletePayload());
  if (!id) { try { id = (await registerAthlete(athletePayload())).id; } catch { return; } }
  const url = shareUrl(id);
  try { await navigator.clipboard.writeText(url); } catch { prompt('Link', url); }
  $('shareBtn').textContent = t('copied');
}

// ---------- Leaderboard ----------
const loadBoard = () => JSON.parse(localStorage.getItem('thiran.board') || '[]');
const saveBoard = (b) => localStorage.setItem('thiran.board', JSON.stringify(b));
function saveAthlete() {
  const a = currentAthlete();
  if (a.overall == null) return;
  const b = loadBoard().filter((x) => !(x.name === a.name && x.college === a.college));
  b.push(a); saveBoard(b);
  log('b', `${t('evSaved')}: ${a.name} (${a.overall})`);
  $('cardModal').hidden = true;
  doFlush().then(renderBoard);
}
let boardSeq = 0;
async function renderBoard() {
  const seq = ++boardSeq;
  const fd = $('fDistrict');
  const sel = fd.value || '';
  const group = $('fGroup').value;
  let server = null;
  if (isOnline() !== false) {
    try { server = await api(`/api/leaderboard?group=${group}&district=${encodeURIComponent(sel)}`, { timeout: 4000 }); } catch { server = null; }
  }
  if (seq !== boardSeq) return; // a newer render started
  $('boardSrc').textContent = server ? '🟢 ' + t('boardServer') : '📱 ' + t('boardLocal');
  $('seedBtn').hidden = $('clearBtn').hidden = !!server;
  if (server) return renderBoardRows(server.rows, server.districts, sel, group, true);
  const all = loadBoard();
  const ds = [...new Set(all.map((x) => x.district))].sort();
  renderBoardRows(all.filter((x) => !sel || x.district === sel), ds, sel, group, false);
}
function renderBoardRows(rows, ds, sel, group, grouped) {
  const fd = $('fDistrict');
  fd.innerHTML = `<option value="">${t('allDistricts')}</option>` + ds.map((d) => `<option>${d}</option>`).join('');
  fd.value = ds.includes(sel) ? sel : '';
  const head = $('bHead'), body = $('bBody');
  body.innerHTML = '';
  const tr = (cells) => { const r = document.createElement('tr'); cells.forEach(([v, cls, html]) => { const td = document.createElement('td'); if (cls) td.className = cls; if (html) td.innerHTML = v; else td.textContent = v; r.append(td); }); body.append(r); };
  const rank = (i) => [`<span class="rank r${i + 1}">${i + 1}</span>`, '', true];
  if (group === 'athlete') {
    head.innerHTML = `<tr><th>${t('thRank')}</th><th>${t('thName')}</th><th>${t('thCollege')}</th><th>${t('thDistrict')}</th><th>🦵</th><th>🧘</th><th>⬆️ cm</th><th>OVR</th><th>${t('thSport')}</th></tr>`;
    rows.sort((a, b) => b.overall - a.overall).forEach((a, i) => tr([rank(i), grouped ? [`<a href="${shareUrl(a.id)}" target="_blank" rel="noopener">${escapeHtml(a.name)}</a>`, '', true] : [a.name], [a.college], [a.district], [a.squats ?? '–'], [a.situps ?? '–'], [a.jump ?? '–'], [a.overall, 'ovr'], [SPORTS[a.sport]?.[0] ?? '']]));
  } else if (grouped) {
    const key = group === 'college' ? 'college' : 'district';
    head.innerHTML = `<tr><th>${t('thRank')}</th><th>${t(key === 'college' ? 'thCollege' : 'thDistrict')}</th><th>${t('thAthletes')}</th><th>${t('thAvg')}</th><th>${t('thBest')}</th></tr>`;
    rows.forEach((g, i) => tr([rank(i), [g.k], [g.n], [g.avg, 'ovr'], [`${g.best.name} (${g.best.overall})`]]));
  } else {
    const key = group === 'college' ? 'college' : 'district';
    const m = new Map();
    rows.forEach((a) => { const g = m.get(a[key]) || []; g.push(a); m.set(a[key], g); });
    head.innerHTML = `<tr><th>${t('thRank')}</th><th>${t(key === 'college' ? 'thCollege' : 'thDistrict')}</th><th>${t('thAthletes')}</th><th>${t('thAvg')}</th><th>${t('thBest')}</th></tr>`;
    [...m.entries()].map(([k, g]) => ({ k, n: g.length, avg: Math.round(g.reduce((s, x) => s + x.overall, 0) / g.length), best: g.sort((a, b) => b.overall - a.overall)[0] }))
      .sort((a, b) => b.avg - a.avg)
      .forEach((g, i) => tr([rank(i), [g.k], [g.n], [g.avg, 'ovr'], [`${g.best.name} (${g.best.overall})`]]));
  }
  if (!body.children.length) tr([['—'], [''], [''], [''], ['']]);
}
function seedBoard() {
  const names = [['Karthik S', 'M', 'Madurai', 'Govt HSS Melur'], ['Priya M', 'F', 'Coimbatore', 'PSG College'], ['Ajith R', 'M', 'Tirunelveli', 'St. Xavier\'s'], ['Divya K', 'F', 'Chennai', 'Crescent Institute'], ['Mohamed A', 'M', 'Chengalpattu', 'Crescent Institute'], ['Lakshmi P', 'F', 'Thanjavur', 'Govt GHSS Thanjavur'], ['Vignesh T', 'M', 'Salem', 'Govt Arts College'], ['Sneha R', 'F', 'Madurai', 'Lady Doak College'], ['Prakash V', 'M', 'Chennai', 'Loyola College'], ['Anitha J', 'F', 'Kanyakumari', 'Govt HSS Nagercoil']];
  const b = loadBoard();
  names.forEach(([name, gender, district, college], i) => {
    const squats = 14 + ((i * 7) % 16), situps = 10 + ((i * 5) % 15), jump = (gender === 'F' ? 26 : 34) + ((i * 9) % 25);
    const r = { squats: rating('squats', squats, gender), situps: rating('situps', situps, gender), jump: rating('jump', jump, gender) };
    b.push({ name, age: 15 + (i % 6), gender, district, college, squats, situps, jump, r, overall: overall(r), sport: suggestSport(r), when: Date.now() - i * 864e5 });
  });
  saveBoard(b); renderBoard();
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Camera ----------
async function startCamera() {
  ensureAudio();
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = s; video.removeAttribute('src'); video.loop = false; stage.classList.remove('file');
    await video.play(); begin();
  } catch (e) { $('loading').textContent = t('camErr') + e.message; }
}
async function startFile(f) {
  ensureAudio();
  video.srcObject?.getTracks?.().forEach((x) => x.stop());
  video.srcObject = null; video.src = URL.createObjectURL(f); video.loop = true; stage.classList.add('file');
  await video.play(); begin();
}
function begin() {
  $('placeholder').hidden = true; $('testBtn').disabled = false; $('camBtn').disabled = true;
  if (!running) { running = true; lastVideoTime = -1; loop(); }
  selectTest(testType);
  log('b', t('evCam'));
  navigator.wakeLock?.request('screen').catch(() => {});
}

// ---------- Language ----------
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
  $('langEn').classList.toggle('active', lang === 'en'); $('langTa').classList.toggle('active', lang === 'ta');
  $('modePill').textContent = t(session ? 'testing' : 'practice');
  $('angleLabel').textContent = t({ squats: 'kneeAngle', situps: 'hipAngle', jump: 'hipRise' }[testType]);
  $('hint').textContent = t({ squats: 'hintSquats', situps: 'hintSitups', jump: 'hintJump' }[testType]);
  $('testBtn').textContent = t(testType === 'jump' ? 'startJump' : 'startTest');
  if (fbSticky) $('feedback').textContent = t(fbSticky);
  renderResults(); renderBoard(); updateSyncBadge();
}

// ---------- Wire up ----------
$('aDistrict').innerHTML = DISTRICTS.map((d) => `<option${d === 'Chengalpattu' ? ' selected' : ''}>${d}</option>`).join('');
$('langEn').onclick = () => { lang = 'en'; localStorage.setItem('thiran.lang', lang); applyLang(); };
$('langTa').onclick = () => { lang = 'ta'; localStorage.setItem('thiran.lang', lang); applyLang(); };
$('camBtn').onclick = startCamera;
$('testBtn').onclick = startTest;
$('cardBtn').onclick = openCard;
$('saveBtn').onclick = saveAthlete;
$('shareBtn').onclick = copyShare;
$('seedBtn').onclick = seedBoard;
$('clearBtn').onclick = () => { saveBoard([]); renderBoard(); };
$('fDistrict').onchange = renderBoard;
$('fGroup').onchange = renderBoard;
$('aHeight').onchange = () => { if (testType === 'jump' && !session) selectTest('jump'); };
$('aGender').onchange = renderResults;
$('fileInput').onchange = (e) => { const f = e.target.files[0]; if (f && pose) startFile(f); e.target.value = ''; };
document.querySelectorAll('.test').forEach((b) => (b.onclick = () => selectTest(b.dataset.test)));
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => (b.closest('.modal').hidden = true)));
$('cardModal').addEventListener('click', (e) => { if (e.target.id === 'cardModal') e.target.hidden = true; });
document.querySelectorAll('.tab').forEach((b) => (b.onclick = () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
  $('viewTest').hidden = b.dataset.view !== 'test'; $('viewBoard').hidden = b.dataset.view !== 'board';
  if (b.dataset.view === 'board') renderBoard();
}));
document.addEventListener('keydown', (e) => {
  if (['INPUT', 'SELECT'].includes(e.target.tagName)) return;
  if (e.key === 't' && running) startTest();
  else if (e.key === 'c') openCard();
  else if (e.key === '1') selectTest('squats'); else if (e.key === '2') selectTest('situps'); else if (e.key === '3') selectTest('jump');
});
applyLang();
selectTest('squats');
checkServer().then(() => { updateSyncBadge(); renderBoard(); doFlush(); });
setInterval(() => { if (pending()) doFlush(); }, 15000);
window.addEventListener('online', () => doFlush());

$('loading').textContent = t('loading');
loadModel().then(() => {
  $('loading').textContent = t('ready'); $('camBtn').disabled = false;
  window.__thiranReady = true;
  window.__thiran = { counters, get jump() { return jump; }, get results() { return results; },
    // test hook: complete a test as if the timer ended with this score
    _complete(type, value, rejected = 0) { results[type] = value; rejects[type] = rejected; formPct[type] = 100; renderResults(); return submitResult(type); } };
}).catch((e) => { $('loading').textContent = 'Model load failed: ' + e.message; console.error(e); });
