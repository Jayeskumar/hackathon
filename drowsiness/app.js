// Vizhi — offline driver drowsiness alert.
// All AI runs in the browser with MediaPipe (Face Landmarker + EfficientDet object detector).
// No server, no API key, no internet needed once the page is loaded.
import { FilesetResolver, FaceLandmarker, ObjectDetector, DrawingUtils } from '../shared/vendor/vision_bundle.mjs';

// ---------- i18n ----------
const T = {
  en: {
    tagline: 'Driver drowsiness alert · runs offline', tabDrive: 'Drive', tabFleet: 'Fleet',
    wakeTitle: 'WAKE UP!', wakeSub: 'Eyes closed too long. Stop the vehicle safely.', ack: "I'm awake",
    calibrating: 'Calibrating… look ahead with eyes open', phTitle: "Point the camera at the driver's face",
    phSub: 'All AI runs on this device. No internet or API key needed.', start: 'Start drive',
    recalibrate: 'Recalibrate', useVideo: 'Use video file', end: 'End trip', settings: 'Trip & alert settings',
    driver: 'Driver', vehicle: 'Vehicle', family: 'Family contact', familyPhone: 'Contact phone',
    eyeThresh: 'Alarm after eyes closed for', phoneToggle: 'Detect phone in hand', fatigue: 'Fatigue score',
    restStops: 'Nearest rest stops', eyes: 'Eyes', blinks: 'Blinks / min', yawns: 'Yawns', head: 'Head',
    phone: 'Phone', alarms: 'Alarms', chart: 'Fatigue over this trip', events: 'Events',
    fleetTitle: 'Fleet dashboard', fleetSub: 'Trips saved on this device. For bus and truck owners to spot risky drivers.',
    thWhen: 'When', thDur: 'Duration', thDistract: 'Distractions', thMax: 'Peak fatigue', thRisk: 'Risk',
    seed: 'Add sample trips', clear: 'Clear history', smsTitle: 'SMS sent to family (simulated)',
    breakTitle: 'Take a break', sampleNote: 'Rest stop list is sample data for the demo.', summaryTitle: 'Trip summary',
    open: 'Open', closed: 'Closed', forward: 'Forward', away: 'Away', down: 'Down', none: 'None', detected: 'In hand!',
    noFace: 'No face', idle: 'Idle', monitoring: 'Monitoring', lvlOk: 'Alert', lvlTired: 'Tired', lvlDrowsy: 'Drowsy',
    sayWake: 'Wake up! Please stop the vehicle safely.', sayRoad: 'Eyes on the road.', sayPhone: 'Put the phone down.',
    sayTired: 'You look tired. Please take a break.', sayNoFace: 'Driver not visible.',
    warnRoad: '👀 Eyes on the road', warnPhone: '📵 Put the phone down', warnNoFace: '⚠ Driver not visible',
    warnYawn: '🥱 Yawning a lot — take a break soon',
    evStart: 'Trip started', evCalib: 'Calibrated', evMicro: 'Eyes closed', evAwake: 'Driver responded in',
    evLongBlink: 'Slow blink', evYawn: 'Yawn', evAway: 'Looking away', evPhone: 'Phone in hand', evNoFace: 'Driver not visible',
    evSms: 'SMS sent to', evTired: 'Fatigue high — break suggested', evEnd: 'Trip ended',
    breakMsg: 'Your fatigue score is {s}. A 15-minute break and some water can prevent an accident.',
    smsBody: 'VIZHI ALERT: {d} ({v}) looks very drowsy at {t}. Fatigue score {s}/100. {a} alarm(s) this trip. Location: {loc}',
    tamilVoiceMissing: 'Tamil voice not installed on this device: speaking in English, showing Tamil text.',
    sumDur: 'Duration', sumAlarms: 'Alarms', sumYawns: 'Yawns', sumDistract: 'Distractions', sumPeak: 'Peak fatigue',
    sumAvg: 'Average fatigue', fsTrips: 'Trips', fsAlarms: 'Total alarms', fsHigh: 'High-risk trips', fsDrivers: 'Drivers',
    rLow: 'Low', rMed: 'Medium', rHigh: 'High', noTrips: 'No trips yet. Finish a drive or add sample trips.',
    loading: 'Loading AI models…', ready: 'AI ready ✓ (offline)', camErr: 'Camera not available: ',
  },
  ta: {
    tagline: 'ஓட்டுநர் தூக்க எச்சரிக்கை · இணையம் தேவையில்லை', tabDrive: 'ஓட்டம்', tabFleet: 'வாகனக் குழு',
    wakeTitle: 'எழுந்திருங்கள்!', wakeSub: 'கண்கள் நீண்ட நேரம் மூடியுள்ளன. வாகனத்தை பாதுகாப்பாக நிறுத்துங்கள்.', ack: 'நான் விழித்திருக்கிறேன்',
    calibrating: 'அளவீடு… கண்களைத் திறந்து நேராகப் பாருங்கள்', phTitle: 'கேமராவை ஓட்டுநரின் முகத்தை நோக்கி வையுங்கள்',
    phSub: 'அனைத்து AI-யும் இந்த சாதனத்திலேயே இயங்குகிறது. இணையம் அல்லது API தேவையில்லை.', start: 'பயணம் தொடங்கு',
    recalibrate: 'மீண்டும் அளவிடு', useVideo: 'வீடியோ கோப்பு', end: 'பயணம் முடி', settings: 'பயண & எச்சரிக்கை அமைப்புகள்',
    driver: 'ஓட்டுநர்', vehicle: 'வாகனம்', family: 'குடும்பத் தொடர்பு', familyPhone: 'தொலைபேசி எண்',
    eyeThresh: 'கண்கள் மூடியிருந்தால் எச்சரிக்கை', phoneToggle: 'கையில் கைப்பேசியைக் கண்டறி', fatigue: 'சோர்வு மதிப்பெண்',
    restStops: 'அருகிலுள்ள ஓய்வு இடங்கள்', eyes: 'கண்கள்', blinks: 'இமைப்பு / நிமி', yawns: 'கொட்டாவி', head: 'தலை',
    phone: 'கைப்பேசி', alarms: 'எச்சரிக்கைகள்', chart: 'இந்தப் பயணத்தின் சோர்வு', events: 'நிகழ்வுகள்',
    fleetTitle: 'வாகனக் குழு டாஷ்போர்டு', fleetSub: 'இந்த சாதனத்தில் சேமிக்கப்பட்ட பயணங்கள். பேருந்து, லாரி உரிமையாளர்களுக்கு.',
    thWhen: 'நேரம்', thDur: 'கால அளவு', thDistract: 'கவனச்சிதறல்', thMax: 'அதிகபட்ச சோர்வு', thRisk: 'அபாயம்',
    seed: 'மாதிரி பயணங்கள் சேர்', clear: 'வரலாற்றை அழி', smsTitle: 'குடும்பத்திற்கு SMS அனுப்பப்பட்டது (மாதிரி)',
    breakTitle: 'ஓய்வு எடுங்கள்', sampleNote: 'ஓய்வு இடப் பட்டியல் டெமோவிற்கான மாதிரித் தரவு.', summaryTitle: 'பயணச் சுருக்கம்',
    open: 'திறந்துள்ளது', closed: 'மூடியுள்ளது', forward: 'நேராக', away: 'திரும்பியுள்ளது', down: 'கீழே', none: 'இல்லை', detected: 'கையில்!',
    noFace: 'முகம் இல்லை', idle: 'தயார்', monitoring: 'கண்காணிப்பு', lvlOk: 'விழிப்புடன்', lvlTired: 'சோர்வு', lvlDrowsy: 'தூக்கக் கலக்கம்',
    sayWake: 'எழுந்திருங்கள்! வாகனத்தை பாதுகாப்பாக நிறுத்துங்கள்.', sayRoad: 'சாலையைப் பாருங்கள்.', sayPhone: 'கைப்பேசியை கீழே வையுங்கள்.',
    sayTired: 'நீங்கள் சோர்வாக இருக்கிறீர்கள். ஓய்வு எடுங்கள்.', sayNoFace: 'ஓட்டுநர் தெரியவில்லை.',
    warnRoad: '👀 சாலையைப் பாருங்கள்', warnPhone: '📵 கைப்பேசியை கீழே வையுங்கள்', warnNoFace: '⚠ ஓட்டுநர் தெரியவில்லை',
    warnYawn: '🥱 அதிக கொட்டாவி — விரைவில் ஓய்வு எடுங்கள்',
    evStart: 'பயணம் தொடங்கியது', evCalib: 'அளவீடு முடிந்தது', evMicro: 'கண்கள் மூடின', evAwake: 'ஓட்டுநர் பதிலளித்த நேரம்',
    evLongBlink: 'மெதுவான இமைப்பு', evYawn: 'கொட்டாவி', evAway: 'வேறு பக்கம் பார்க்கிறார்', evPhone: 'கையில் கைப்பேசி', evNoFace: 'ஓட்டுநர் தெரியவில்லை',
    evSms: 'SMS அனுப்பப்பட்டது:', evTired: 'அதிக சோர்வு — ஓய்வு பரிந்துரை', evEnd: 'பயணம் முடிந்தது',
    breakMsg: 'உங்கள் சோர்வு மதிப்பெண் {s}. 15 நிமிட ஓய்வும் தண்ணீரும் விபத்தைத் தடுக்கும்.',
    smsBody: 'விழி எச்சரிக்கை: {d} ({v}) {t} மணிக்கு மிகவும் தூக்கக் கலக்கத்தில் உள்ளார். சோர்வு {s}/100. இந்தப் பயணத்தில் {a} எச்சரிக்கை(கள்). இடம்: {loc}',
    tamilVoiceMissing: 'இந்த சாதனத்தில் தமிழ் குரல் இல்லை: ஆங்கிலத்தில் பேசும், தமிழில் காட்டும்.',
    sumDur: 'கால அளவு', sumAlarms: 'எச்சரிக்கைகள்', sumYawns: 'கொட்டாவி', sumDistract: 'கவனச்சிதறல்', sumPeak: 'அதிகபட்ச சோர்வு',
    sumAvg: 'சராசரி சோர்வு', fsTrips: 'பயணங்கள்', fsAlarms: 'மொத்த எச்சரிக்கைகள்', fsHigh: 'அதிக அபாயப் பயணங்கள்', fsDrivers: 'ஓட்டுநர்கள்',
    rLow: 'குறைவு', rMed: 'நடுத்தரம்', rHigh: 'அதிகம்', noTrips: 'இன்னும் பயணங்கள் இல்லை.',
    loading: 'AI மாடல்கள் ஏற்றப்படுகின்றன…', ready: 'AI தயார் ✓ (இணையம் இல்லாமல்)', camErr: 'கேமரா கிடைக்கவில்லை: ',
  },
};
let lang = localStorage.getItem('vizhi.lang') || 'en';
const t = (k) => T[lang][k] ?? T.en[k] ?? k;
const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const video = $('video'), overlay = $('overlay'), ctx = overlay.getContext('2d'), stage = $('stage');
const chart = $('chart'), cctx = chart.getContext('2d');

// ---------- Landmark indices (MediaPipe 478-point face mesh) ----------
const LEFT_EYE = [33, 160, 158, 133, 153, 144];   // p1..p6 for EAR
const RIGHT_EYE = [362, 385, 387, 263, 373, 380];
const NOSE = 1, CHEEK_L = 234, CHEEK_R = 454, FOREHEAD = 10, CHIN = 152;
const LIP_TOP = 13, LIP_BOT = 14, MOUTH_L = 78, MOUTH_R = 308;

// ---------- Tunables ----------
const CFG = {
  blinkMaxMs: 400,       // closures shorter than this are normal blinks
  yawnJaw: 0.5,          // jawOpen blendshape threshold
  yawnMar: 0.55,         // mouth aspect ratio threshold
  yawnMinMs: 1200,       // sustained open mouth = yawn (talking is shorter)
  awayYaw: 0.17,         // deviation of nose position from calibrated centre
  awayPitch: 0.11,
  awayMs: 2500,
  noFaceMs: 3000,
  phoneEvery: 5,         // run phone detector every N frames
  calibMs: 3000,
};

// ---------- State ----------
let faceLandmarker, phoneDetector, drawer;
let running = false, rafId = 0, lastVideoTime = -1, frameNo = 0;
let audioCtx, sirenOsc, sirenGain, sirenTimer, voiceTimer;
let fps = 0, fpsT = performance.now(), fpsN = 0;
let S; // per-trip state

function newTrip() {
  return {
    start: Date.now(),
    calib: null, calibSamples: [], calibUntil: 0,
    earS: null,
    closedSince: null, alarmActive: false, alarmAt: 0, openSince: null,
    yawnSince: null, yawnCounted: false,
    awaySince: null, awayLogged: false,
    noFaceSince: null, noFaceLogged: false,
    phoneHits: [], phoneActive: false,
    blinks: [], longBlinks: [], yawns: [], micro: [], away: [], phones: [], perclos: [],
    fatigue: 0, fatigueDisp: 0, peak: 0, fatigueSum: 0, fatigueN: 0,
    series: [], lastSeriesAt: 0, alarmMarks: [],
    lastSmsAt: 0, lastTiredAt: 0, alarms: 0,
    loc: null,
  };
}
S = newTrip();

// ---------- Model loading ----------
async function loadModels() {
  const fileset = await FilesetResolver.forVisionTasks('../shared/vendor/wasm');
  const mk = async (delegate) => {
    faceLandmarker = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: './models/face_landmarker.task', delegate },
      runningMode: 'VIDEO', numFaces: 1,
      outputFaceBlendshapes: true,
      minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    phoneDetector = await ObjectDetector.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: './models/efficientdet_lite0.tflite', delegate },
      runningMode: 'VIDEO', scoreThreshold: 0.3, maxResults: 3, categoryAllowlist: ['cell phone'],
    });
  };
  try { await mk('GPU'); } catch (e) { console.warn('GPU delegate failed, using CPU', e); await mk('CPU'); }
  drawer = new DrawingUtils(ctx);
}

// ---------- Geometry ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function earOf(P, ids) {
  const [p1, p2, p3, p4, p5, p6] = ids.map(P);
  return (dist(p2, p6) + dist(p3, p5)) / (2 * dist(p1, p4));
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const within = (arr, ms, now) => arr.filter((x) => now - x <= ms).length;

// ---------- Audio ----------
function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
function startSiren() {
  ensureAudio();
  if (sirenOsc) return;
  sirenOsc = audioCtx.createOscillator();
  sirenGain = audioCtx.createGain();
  sirenOsc.type = 'square';
  sirenOsc.frequency.value = 880;
  sirenGain.gain.value = 0.35;
  sirenOsc.connect(sirenGain).connect(audioCtx.destination);
  sirenOsc.start();
  let hi = false;
  sirenTimer = setInterval(() => { hi = !hi; sirenOsc.frequency.setValueAtTime(hi ? 1320 : 880, audioCtx.currentTime); }, 260);
}
function stopSiren() {
  clearInterval(sirenTimer); sirenTimer = null;
  if (sirenOsc) { try { sirenOsc.stop(); } catch {} sirenOsc.disconnect(); sirenOsc = null; }
}
function chime(freqs = [988, 1319]) {
  ensureAudio();
  const t0 = audioCtx.currentTime;
  freqs.forEach((f, i) => {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + i * 0.18);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + i * 0.18 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.18 + 0.16);
    o.connect(g).connect(audioCtx.destination);
    o.start(t0 + i * 0.18); o.stop(t0 + i * 0.18 + 0.2);
  });
}

// ---------- Speech (built-in browser TTS, offline on most devices) ----------
let voices = [];
const loadVoices = () => { voices = speechSynthesis.getVoices(); };
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
const findVoice = (prefix) => voices.find((v) => v.lang?.toLowerCase().startsWith(prefix));
function speak(key) {
  if (!('speechSynthesis' in window)) return;
  let text = t(key), voice, l = 'en-IN';
  if (lang === 'ta') {
    voice = findVoice('ta');
    if (voice) l = 'ta-IN'; else { text = T.en[key]; voice = findVoice('en-in') || findVoice('en'); }
  } else voice = findVoice('en-in') || findVoice('en');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = l; if (voice) u.voice = voice; u.rate = 1.05; u.volume = 1;
  speechSynthesis.speak(u);
}

// ---------- Event log ----------
function log(cls, msg) {
  const li = document.createElement('li');
  const now = new Date();
  li.innerHTML = `<time>${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time><span class="${cls}"></span>`;
  li.lastChild.textContent = msg;
  $('log').prepend(li);
  while ($('log').children.length > 60) $('log').lastChild.remove();
}

// ---------- Warnings ----------
let warnKey = null;
function showWarn(key, red = false) {
  if (warnKey === key) return;
  warnKey = key;
  const w = $('warnBanner'); w.textContent = t(key); w.classList.toggle('red', red); w.hidden = false;
}
function clearWarn(key) { if (!key || warnKey === key) { warnKey = null; $('warnBanner').hidden = true; } }

// ---------- Alarm ----------
function raiseAlarm(now) {
  if (S.alarmActive) return;
  S.alarmActive = true; S.alarmAt = now; S.alarms++;
  S.micro.push(now); S.alarmMarks.push((Date.now() - S.start) / 1000);
  $('alarmOverlay').hidden = false;
  startSiren();
  speak('sayWake');
  voiceTimer = setInterval(() => speak('sayWake'), 3500);
  log('r', `${t('evMicro')} ≥ ${$('closeSec').value}s`);
  navigator.vibrate?.([400, 150, 400, 150, 400]);
}
function clearAlarm(now, manual = false) {
  if (!S.alarmActive) return;
  S.alarmActive = false;
  $('alarmOverlay').hidden = true;
  stopSiren(); clearInterval(voiceTimer); speechSynthesis?.cancel();
  log('g', `${t('evAwake')} ${((now - S.alarmAt) / 1000).toFixed(1)} s${manual ? ' (✓)' : ''}`);
}

// ---------- Main per-frame processing ----------
function processFace(res, now) {
  const W = video.videoWidth, H = video.videoHeight;
  const face = res.faceLandmarks?.[0];

  if (!face) {
    S.closedSince = null; S.yawnSince = null; S.awaySince = null;
    if (S.noFaceSince == null) S.noFaceSince = now;
    if (now - S.noFaceSince > CFG.noFaceMs && !S.noFaceLogged && !S.calibUntil) {
      S.noFaceLogged = true; S.away.push(now); log('a', t('evNoFace'));
      showWarn('warnNoFace'); chime([660, 440]); speak('sayNoFace');
    }
    setEyes(null);
    return null;
  }
  if (S.noFaceSince != null) { S.noFaceSince = null; S.noFaceLogged = false; clearWarn('warnNoFace'); }

  S.lastFace = face;
  const P = (i) => ({ x: face[i].x * W, y: face[i].y * H });
  const ear = (earOf(P, LEFT_EYE) + earOf(P, RIGHT_EYE)) / 2;
  S.earS = S.earS == null ? ear : S.earS * 0.5 + ear * 0.5;
  const bs = {};
  (res.faceBlendshapes?.[0]?.categories || []).forEach((c) => { bs[c.categoryName] = c.score; });
  const blink = ((bs.eyeBlinkLeft || 0) + (bs.eyeBlinkRight || 0)) / 2;
  const jaw = bs.jawOpen || 0;
  const mar = dist(P(LIP_TOP), P(LIP_BOT)) / dist(P(MOUTH_L), P(MOUTH_R));
  const nose = P(NOSE), cl = P(CHEEK_L), cr = P(CHEEK_R), fh = P(FOREHEAD), ch = P(CHIN);
  const yawR = (nose.x - cl.x) / (cr.x - cl.x);
  const pitchR = (nose.y - fh.y) / (ch.y - fh.y);

  // --- Calibration: learn this driver's open-eye EAR and neutral head pose ---
  if (S.calibUntil) {
    S.calibSamples.push({ ear, yawR, pitchR });
    const left = Math.max(0, S.calibUntil - now);
    $('calibCount').textContent = Math.max(1, Math.ceil(left / 1000));
    if (left <= 0 && S.calibSamples.length >= 15) finishCalibration();
    return { face, closed: false, yawn: false, away: false };
  }
  const C = S.calib || { earThr: 0.2, yaw: 0.5, pitch: pitchR };

  // --- Eyes ---
  const closed = S.earS < C.earThr || blink > 0.62;
  S.perclos.push({ t: now, c: closed });
  while (S.perclos.length && now - S.perclos[0].t > 60000) S.perclos.shift();
  const alarmMs = parseFloat($('closeSec').value) * 1000;
  if (closed) {
    S.openSince = null;
    if (S.closedSince == null) S.closedSince = now;
    if (now - S.closedSince >= alarmMs) raiseAlarm(now);
  } else {
    if (S.closedSince != null) {
      const d = now - S.closedSince;
      if (d < CFG.blinkMaxMs) S.blinks.push(now);
      else if (d < alarmMs) { S.longBlinks.push(now); log('a', `${t('evLongBlink')} ${(d / 1000).toFixed(1)} s`); }
      S.closedSince = null;
    }
    if (S.openSince == null) S.openSince = now;
    if (S.alarmActive && now - S.openSince > 900) clearAlarm(now);
  }
  setEyes(closed, S.earS, C.earThr, S.closedSince ? now - S.closedSince : 0);

  // --- Yawn ---
  const mouthOpen = jaw > CFG.yawnJaw || mar > CFG.yawnMar;
  if (mouthOpen) {
    if (S.yawnSince == null) { S.yawnSince = now; S.yawnCounted = false; }
    if (!S.yawnCounted && now - S.yawnSince > CFG.yawnMinMs) {
      S.yawnCounted = true; S.yawns.push(now); log('a', t('evYawn'));
      if (within(S.yawns, 5 * 60000, now) >= 3) { showWarn('warnYawn'); setTimeout(() => clearWarn('warnYawn'), 4000); }
    }
  } else S.yawnSince = null;
  $('vYawn').textContent = S.yawns.length;
  $('vJaw').textContent = `mouth ${(Math.max(jaw, mar)).toFixed(2)}`;
  $('mYawn').className = 'metric' + (mouthOpen ? ' mid' : '');

  // --- Head pose / distraction ---
  const dy = yawR - C.yaw, dp = pitchR - C.pitch;
  const away = Math.abs(dy) > CFG.awayYaw || Math.abs(dp) > CFG.awayPitch;
  if (away && !S.alarmActive) {
    if (S.awaySince == null) S.awaySince = now;
    if (now - S.awaySince > CFG.awayMs && !S.awayLogged) {
      S.awayLogged = true; S.away.push(now); log('a', t('evAway'));
      showWarn('warnRoad'); chime(); speak('sayRoad');
    }
  } else {
    S.awaySince = null;
    if (S.awayLogged) { S.awayLogged = false; clearWarn('warnRoad'); }
  }
  $('vHead').textContent = away ? (dp > CFG.awayPitch ? t('down') : t('away')) : t('forward');
  $('vPose').textContent = `yaw ${(dy * 100).toFixed(0)} · pitch ${(dp * 100).toFixed(0)}`;
  $('mHead').className = 'metric' + (S.awayLogged ? ' bad' : away ? ' mid' : '');

  return { face, closed, yawn: mouthOpen, away };
}

function setEyes(closed, ear, thr, closedMs) {
  if (closed == null) { $('vEyes').textContent = t('noFace'); $('mEyes').className = 'metric mid'; return; }
  $('vEyes').textContent = closed ? `${t('closed')} ${(closedMs / 1000).toFixed(1)}s` : t('open');
  $('vEar').textContent = `EAR ${ear.toFixed(3)} / thr ${thr.toFixed(3)}`;
  $('mEyes').className = 'metric' + (closed ? (closedMs > 1000 ? ' bad' : ' mid') : '');
}

function processPhone(now) {
  if (!phoneDetector || !$('phoneDetect').checked) { S.phoneBox = null; return; }
  const r = phoneDetector.detectForVideo(video, now);
  const det = r.detections?.find((d) => d.categories?.[0]?.categoryName === 'cell phone');
  S.phoneBox = det ? det.boundingBox : null;
  S.phoneScore = det ? det.categories[0].score : 0;
  S.phoneHits.push(!!det); if (S.phoneHits.length > 4) S.phoneHits.shift();
  const active = S.phoneHits.filter(Boolean).length >= 2;
  if (active && !S.phoneActive) {
    S.phoneActive = true; S.phones.push(now); log('r', t('evPhone'));
    showWarn('warnPhone', true); chime([1319, 988, 1319]); speak('sayPhone');
  } else if (!active && S.phoneActive) { S.phoneActive = false; clearWarn('warnPhone'); }
  $('vPhone').textContent = S.phoneActive ? t('detected') : t('none');
  $('vPhoneSub').textContent = det ? `conf ${(S.phoneScore * 100).toFixed(0)}%` : ' ';
  $('mPhone').className = 'metric' + (S.phoneActive ? ' bad' : '');
}

// ---------- Fatigue score (0–100) ----------
function updateFatigue(now) {
  const n = S.perclos.length;
  const perclos = n ? S.perclos.filter((p) => p.c).length / n : 0;
  const blinkRate = within(S.blinks, 60000, now);
  const score =
    clamp((perclos - 0.06) / 0.24, 0, 1) * 40 +           // PERCLOS: % of last minute eyes were closed
    Math.min(within(S.yawns, 5 * 60000, now), 4) * 7.5 +   // yawns in last 5 min
    Math.min(within(S.micro, 10 * 60000, now), 2) * 20 +   // microsleeps in last 10 min
    Math.min(within(S.longBlinks, 2 * 60000, now), 5) * 3 + // slow blinks in last 2 min
    Math.min(within(S.away, 5 * 60000, now) + within(S.phones, 5 * 60000, now), 3) * 4;
  S.fatigue = clamp(score, 0, 100);
  S.fatigueDisp += (S.fatigue - S.fatigueDisp) * 0.08;
  const f = Math.round(S.fatigueDisp);
  S.peak = Math.max(S.peak, f);

  $('vBlink').textContent = Math.round(blinkRate);
  $('vPerclos').textContent = `PERCLOS ${(perclos * 100).toFixed(0)}%`;
  $('mBlink').className = 'metric' + (perclos > 0.2 ? ' bad' : perclos > 0.12 ? ' mid' : '');
  $('fatigueVal').textContent = f;
  const lvl = f >= 60 ? 'danger' : f >= 30 ? 'tired' : 'ok';
  const color = { ok: 'var(--green)', tired: 'var(--amber)', danger: 'var(--red)' }[lvl];
  $('ringFg').style.strokeDashoffset = 326.7 * (1 - f / 100);
  $('ringFg').style.stroke = color;
  $('levelBadge').className = 'level ' + lvl;
  $('levelBadge').textContent = t({ ok: 'lvlOk', tired: 'lvlTired', danger: 'lvlDrowsy' }[lvl]);
  stage.className = 'stage mirror ' + (S.alarmActive ? 'danger' : lvl);
  setPill(S.alarmActive ? 'danger' : lvl, t('monitoring'));

  // once a second: chart sample, trip stats, escalation
  if (now - S.lastSeriesAt >= 1000) {
    S.lastSeriesAt = now;
    S.series.push({ s: (Date.now() - S.start) / 1000, f });
    S.fatigueSum += f; S.fatigueN++;
    drawChart();
    const secs = Math.floor((Date.now() - S.start) / 1000);
    $('vTrip').textContent = `trip ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    $('vAlarms').textContent = S.alarms;
    $('mAlarms').className = 'metric' + (S.alarms ? ' bad' : '');

    if (f >= 60 && Date.now() - S.lastTiredAt > 3 * 60000 && !S.alarmActive) {
      S.lastTiredAt = Date.now(); log('a', t('evTired')); speak('sayTired'); openBreak();
    }
    const veryDrowsy = f >= 75 || within(S.micro, 10 * 60000, now) >= 2;
    if (veryDrowsy && Date.now() - S.lastSmsAt > 10 * 60000) { S.lastSmsAt = Date.now(); sendSms(f); }
  }
}

function setPill(cls, text) { $('statusPill').className = 'pill ' + cls; $('statusText').textContent = text; }

// ---------- Drawing ----------
function draw(info) {
  if (overlay.width !== video.videoWidth) { overlay.width = video.videoWidth; overlay.height = video.videoHeight; }
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  if (info?.face) {
    const f = info.face;
    drawer.drawConnectors(f, FaceLandmarker.FACE_LANDMARKS_TESSELATION, { color: 'rgba(255,255,255,0.08)', lineWidth: 1 });
    const eyeColor = info.closed ? '#ef4444' : '#22c55e';
    for (const set of [FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE]) {
      drawer.drawConnectors(f, set, { color: eyeColor, lineWidth: 3 });
    }
    drawer.drawConnectors(f, FaceLandmarker.FACE_LANDMARKS_LIPS, { color: info.yawn ? '#f59e0b' : 'rgba(96,165,250,0.8)', lineWidth: 2 });
    drawer.drawConnectors(f, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, { color: info.away ? '#f59e0b' : 'rgba(255,255,255,0.25)', lineWidth: 2 });
  }
  if (S.phoneBox) {
    const b = S.phoneBox;
    ctx.strokeStyle = S.phoneActive ? '#ef4444' : '#f59e0b'; ctx.lineWidth = 4;
    ctx.strokeRect(b.originX, b.originY, b.width, b.height);
  }
}

function drawChart() {
  const dpr = window.devicePixelRatio || 1;
  const w = chart.clientWidth, h = chart.clientHeight;
  if (chart.width !== w * dpr) { chart.width = w * dpr; chart.height = h * dpr; }
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cctx.clearRect(0, 0, w, h);
  const pad = { l: 26, r: 6, t: 6, b: 16 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  cctx.font = '10px system-ui'; cctx.fillStyle = '#9aa1ae';
  // zones
  [[60, 100, 'rgba(239,68,68,.10)'], [30, 60, 'rgba(245,158,11,.08)']].forEach(([a, b, c]) => {
    cctx.fillStyle = c; cctx.fillRect(pad.l, pad.t + ih * (1 - b / 100), iw, ih * (b - a) / 100);
  });
  cctx.fillStyle = '#9aa1ae';
  [0, 30, 60, 100].forEach((v) => cctx.fillText(v, 2, pad.t + ih * (1 - v / 100) + 3));
  const pts = S.series;
  if (pts.length < 2) return;
  const span = Math.max(60, pts[pts.length - 1].s);
  const X = (s) => pad.l + (s / span) * iw, Y = (f) => pad.t + ih * (1 - f / 100);
  S.alarmMarks.forEach((s) => { cctx.fillStyle = 'rgba(239,68,68,.9)'; cctx.fillRect(X(s) - 1, pad.t, 2, ih); });
  const g = cctx.createLinearGradient(0, pad.t, 0, pad.t + ih);
  g.addColorStop(0, '#ef4444'); g.addColorStop(0.45, '#f59e0b'); g.addColorStop(1, '#22c55e');
  cctx.strokeStyle = g; cctx.lineWidth = 2; cctx.beginPath();
  pts.forEach((p, i) => (i ? cctx.lineTo(X(p.s), Y(p.f)) : cctx.moveTo(X(p.s), Y(p.f))));
  cctx.stroke();
  cctx.fillStyle = '#9aa1ae';
  cctx.fillText(`${Math.round(span / 60)} min`, w - 34, h - 3);
}

// ---------- Loop ----------
function loop() {
  if (!running) return;
  const now = performance.now();
  if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    frameNo++;
    if (S.calibUntil && now > S.calibUntil + 5000) finishCalibration(); // slow device / no face → use what we have
    const res = faceLandmarker.detectForVideo(video, now);
    const info = processFace(res, now);
    if (frameNo % CFG.phoneEvery === 0) processPhone(now);
    if (!S.calibUntil) updateFatigue(now);
    draw(info);
    fpsN++;
    if (now - fpsT > 1000) { fps = fpsN * 1000 / (now - fpsT); fpsN = 0; fpsT = now; $('fps').textContent = `${fps.toFixed(0)} fps · on-device`; }
  }
  rafId = requestAnimationFrame(loop);
}

// ---------- Calibration ----------
function startCalibration() {
  S.calibSamples = []; S.calibUntil = performance.now() + CFG.calibMs;
  $('calibOverlay').hidden = false; setPill('', t('calibrating'));
}
function finishCalibration() {
  S.calibUntil = 0; $('calibOverlay').hidden = true;
  const s = S.calibSamples;
  if (s.length < 5) { S.calib = null; log('a', `${t('evCalib')}: defaults (face not seen)`); return; }
  const earOpen = median(s.map((x) => x.ear));
  S.calib = {
    earOpen,
    earThr: clamp(earOpen * 0.72, 0.12, 0.27),
    yaw: median(s.map((x) => x.yawR)),
    pitch: median(s.map((x) => x.pitchR)),
  };
  log('b', `${t('evCalib')}: EAR ${earOpen.toFixed(3)} → thr ${S.calib.earThr.toFixed(3)}`);
  chime([784, 1047]);
}

// ---------- Start / stop ----------
async function startCamera() {
  ensureAudio();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    video.srcObject = stream; video.removeAttribute('src'); video.loop = false;
    await video.play();
    beginTrip();
  } catch (e) {
    $('loading').textContent = t('camErr') + e.message;
    $('placeholder').hidden = false;
  }
}
async function startFile(file) {
  ensureAudio();
  stopStream();
  video.srcObject = null; video.src = URL.createObjectURL(file); video.loop = true;
  await video.play();
  beginTrip();
}
function stopStream() { video.srcObject?.getTracks?.().forEach((tr) => tr.stop()); }

let wakeLock;
function beginTrip() {
  if (running) endTrip(false);
  S = newTrip();
  $('log').innerHTML = '';
  $('placeholder').hidden = true;
  running = true; lastVideoTime = -1;
  $('startBtn').disabled = true; $('calibBtn').disabled = false; $('endBtn').disabled = false;
  log('b', t('evStart'));
  navigator.geolocation?.getCurrentPosition((p) => { S.loc = { lat: p.coords.latitude, lon: p.coords.longitude, real: true }; }, () => {}, { timeout: 5000 });
  navigator.wakeLock?.request('screen').then((l) => (wakeLock = l)).catch(() => {});
  startCalibration();
  loop();
}
function endTrip(showSummary = true) {
  if (!running) return;
  running = false; cancelAnimationFrame(rafId);
  clearAlarm(performance.now()); clearWarn();
  stopStream(); video.pause();
  wakeLock?.release?.().catch(() => {});
  $('startBtn').disabled = false; $('calibBtn').disabled = true; $('endBtn').disabled = true;
  setPill('', t('idle'));
  stage.className = 'stage mirror';
  $('placeholder').hidden = false;
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  const trip = {
    when: S.start, driver: $('driverName').value, vehicle: $('vehicleNo').value,
    durSec: Math.round((Date.now() - S.start) / 1000), alarms: S.alarms, yawns: S.yawns.length,
    distractions: S.away.length + S.phones.length, peak: S.peak,
    avg: S.fatigueN ? Math.round(S.fatigueSum / S.fatigueN) : 0,
  };
  log('b', t('evEnd'));
  if (trip.durSec >= 5) saveTrip(trip);
  if (showSummary) openSummary(trip);
}

// ---------- SMS / break / summary ----------
const DEMO_LOC = { lat: 12.8760, lon: 80.0830, real: false }; // Vandalur (venue) — used when GPS is unavailable
const REST_STOPS = [ // sample data for demo
  { name: 'Tea stall & rest area — Vandalur, GST Rd', lat: 12.8925, lon: 80.0810 },
  { name: 'Fuel station with restrooms — Guduvanchery', lat: 12.8450, lon: 80.0600 },
  { name: 'Highway food court — Maraimalai Nagar', lat: 12.7920, lon: 80.0240 },
  { name: 'Truck lay-by — Chengalpattu bypass', lat: 12.6930, lon: 79.9770 },
  { name: 'Fuel station & café — Tambaram', lat: 12.9250, lon: 80.1270 },
];
function km(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function sendSms(f) {
  const loc = S.loc || DEMO_LOC;
  const locStr = `https://maps.google.com/?q=${loc.lat.toFixed(5)},${loc.lon.toFixed(5)}${loc.real ? '' : ' (demo)'}`;
  $('smsTo').textContent = `To: ${$('familyName').value} · ${$('familyPhone').value}`;
  $('smsBody').textContent = fmt(t('smsBody'), {
    d: $('driverName').value, v: $('vehicleNo').value, t: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    s: Math.round(f), a: S.alarms, loc: locStr,
  });
  $('smsModal').hidden = false;
  log('r', `${t('evSms')} ${$('familyName').value}`);
}
function openBreak() {
  const loc = S.loc || DEMO_LOC;
  $('breakMsg').textContent = fmt(t('breakMsg'), { s: Math.round(S.fatigueDisp) });
  const list = REST_STOPS.map((s) => ({ ...s, d: km(loc, s) })).sort((a, b) => a.d - b.d).slice(0, 3);
  $('stops').innerHTML = '';
  list.forEach((s) => {
    const li = document.createElement('li');
    li.innerHTML = `<span></span><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}">${s.d.toFixed(1)} km →</a>`;
    li.firstChild.textContent = s.name;
    $('stops').append(li);
  });
  $('breakModal').hidden = false;
}
const mmss = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
function openSummary(tr) {
  const items = [['sumDur', mmss(tr.durSec)], ['sumAlarms', tr.alarms], ['sumYawns', tr.yawns], ['sumDistract', tr.distractions], ['sumPeak', tr.peak], ['sumAvg', tr.avg]];
  $('summary').innerHTML = items.map(([k, v]) => `<div><small>${t(k)}</small><b>${v}</b></div>`).join('');
  $('summaryModal').hidden = false;
}

// ---------- Fleet (localStorage) ----------
const loadTrips = () => JSON.parse(localStorage.getItem('vizhi.trips') || '[]');
const saveTrips = (a) => localStorage.setItem('vizhi.trips', JSON.stringify(a));
function saveTrip(tr) { const a = loadTrips(); a.unshift(tr); saveTrips(a.slice(0, 200)); renderFleet(); }
const riskOf = (tr) => (tr.alarms >= 2 || tr.peak >= 60 ? 'high' : tr.alarms >= 1 || tr.peak >= 30 || tr.distractions >= 3 ? 'med' : 'low');
function renderFleet() {
  const trips = loadTrips();
  const body = $('fleetBody');
  body.innerHTML = '';
  if (!trips.length) body.innerHTML = `<tr><td colspan="9" class="muted">${t('noTrips')}</td></tr>`;
  trips.forEach((tr) => {
    const r = riskOf(tr);
    const row = document.createElement('tr');
    const cells = [new Date(tr.when).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }), tr.driver, tr.vehicle, mmss(tr.durSec), tr.alarms, tr.yawns, tr.distractions, tr.peak];
    cells.forEach((c) => { const td = document.createElement('td'); td.textContent = c; row.append(td); });
    const td = document.createElement('td');
    td.innerHTML = `<span class="risk ${r}">${t({ low: 'rLow', med: 'rMed', high: 'rHigh' }[r])}</span>`;
    row.append(td); body.append(row);
  });
  const drivers = new Set(trips.map((x) => x.driver)).size;
  const stats = [['fsTrips', trips.length], ['fsDrivers', drivers], ['fsAlarms', trips.reduce((s, x) => s + x.alarms, 0)], ['fsHigh', trips.filter((x) => riskOf(x) === 'high').length]];
  $('fleetStats').innerHTML = stats.map(([k, v]) => `<div><small>${t(k)}</small><b>${v}</b></div>`).join('');
}
function seedTrips() {
  const names = [['Murugan K', 'TN 22 BX 4410'], ['Selvi R', 'TN 09 CK 7781'], ['Arjun P', 'TN 01 AQ 3302'], ['Fathima S', 'TN 11 Z 9087']];
  const a = loadTrips();
  for (let i = 0; i < 8; i++) {
    const [d, v] = names[i % names.length];
    const alarms = [0, 0, 1, 0, 3, 0, 2, 0][i];
    a.push({ when: Date.now() - (i + 1) * 3.7 * 3600e3, driver: d, vehicle: v, durSec: 1800 + i * 997 % 7200, alarms, yawns: alarms * 2 + (i % 3), distractions: i % 4, peak: Math.min(95, 12 + alarms * 25 + (i % 3) * 6), avg: 10 + alarms * 8 });
  }
  saveTrips(a); renderFleet();
}

// ---------- Language ----------
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $('langEn').classList.toggle('active', lang === 'en');
  $('langTa').classList.toggle('active', lang === 'ta');
  if (!running) setPill('', t('idle'));
  renderFleet();
  if (lang === 'ta' && voices.length && !findVoice('ta')) log('b', t('tamilVoiceMissing'));
}

// ---------- Wire up ----------
$('langEn').onclick = () => { lang = 'en'; localStorage.setItem('vizhi.lang', lang); applyLang(); };
$('langTa').onclick = () => { lang = 'ta'; localStorage.setItem('vizhi.lang', lang); applyLang(); };
$('startBtn').onclick = startCamera;
$('calibBtn').onclick = startCalibration;
$('endBtn').onclick = () => endTrip(true);
$('ackBtn').onclick = () => clearAlarm(performance.now(), true);
$('fileInput').onchange = (e) => { const f = e.target.files[0]; if (f && faceLandmarker) startFile(f); e.target.value = ''; };
$('breakBtn').onclick = openBreak;
$('closeSec').oninput = (e) => { $('closeSecLabel').textContent = parseFloat(e.target.value).toFixed(1); };
$('seedBtn').onclick = seedTrips;
$('clearBtn').onclick = () => { saveTrips([]); renderFleet(); };
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => (b.closest('.modal').hidden = true)));
document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) m.hidden = true; }));
document.querySelectorAll('.tab').forEach((b) => (b.onclick = () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
  $('viewDrive').hidden = b.dataset.view !== 'drive';
  $('viewFleet').hidden = b.dataset.view !== 'fleet';
  if (b.dataset.view === 'fleet') renderFleet();
}));
// Keyboard shortcuts for the demo: S start, C recalibrate, E end, Space = I'm awake
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === ' ' && S.alarmActive) { e.preventDefault(); clearAlarm(performance.now(), true); }
  else if (e.key === 's' && !running && faceLandmarker) startCamera();
  else if (e.key === 'c' && running) startCalibration();
  else if (e.key === 'e' && running) endTrip(true);
});
stage.classList.add('mirror');
applyLang();
drawChart();

$('loading').textContent = t('loading');
loadModels().then(() => {
  $('loading').textContent = t('ready');
  $('startBtn').disabled = false;
  window.__vizhiReady = true;
  window.__vizhi = { get S() { return S; } }; // debug / automated tests
}).catch((e) => { $('loading').textContent = 'Model load failed: ' + e.message; console.error(e); });
