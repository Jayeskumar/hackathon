// Pure, testable fitness logic (no DOM). Used by app.js and by tests.

// Angle at b (degrees) between a-b-c. Works in 2D or 3D ({x,y,z}).
export function angle(a, b, c) {
  const v1 = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)];
  const v2 = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
  const dot = v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2];
  const m = Math.hypot(...v1) * Math.hypot(...v2);
  if (!m) return 180;
  return (Math.acos(Math.max(-1, Math.min(1, dot / m))) * 180) / Math.PI;
}

// Angle of segment a→b from vertical, in degrees (0 = upright).
export function leanFromVertical(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = (b.z || 0) - (a.z || 0);
  const m = Math.hypot(dx, dy, dz);
  if (!m) return 0;
  return (Math.acos(Math.min(1, Math.abs(dy) / m)) * 180) / Math.PI;
}

// Generic rep counter for movements where the joint angle is high at rest and low at the
// bottom of the rep (squat knee angle, sit-up hip angle).
//   rest   : angle above which the athlete is "at rest" (standing / lying back)
//   attempt: angle below which a movement has started
//   target : angle the athlete must reach for a valid (full) rep
// A movement that starts but never reaches `target` before returning to rest is a REJECTED
// rep (e.g. a half squat). Light smoothing + a minimum rep duration filter jitter.
export class RepCounter {
  constructor({ rest, attempt, target, minRepMs = 500, smooth = 0.5 }) {
    Object.assign(this, { rest, attempt, target, minRepMs, smooth });
    this.reset();
  }
  reset() {
    this.state = 'rest';
    this.valid = 0;
    this.rejected = 0;
    this.min = 180;
    this.startT = 0;
    this.a = null;
    this.formIssues = 0;
    this.repForm = [];
    this.curIssue = false;
  }
  // angleDeg: current joint angle; t: ms; formBad: true if form is bad this frame
  update(angleDeg, t, formBad = false) {
    this.a = this.a == null ? angleDeg : this.a * this.smooth + angleDeg * (1 - this.smooth);
    const a = this.a;
    if (this.state === 'rest') {
      if (a < this.attempt) { this.state = 'moving'; this.min = a; this.startT = t; this.curIssue = false; }
      return null;
    }
    // moving
    this.min = Math.min(this.min, a);
    if (formBad && a < (this.attempt + this.target) / 2) this.curIssue = true;
    if (a > this.rest) {
      this.state = 'rest';
      const dur = t - this.startT;
      if (dur < this.minRepMs) return null; // jitter, ignore
      if (this.min <= this.target) {
        this.valid++;
        this.repForm.push(!this.curIssue);
        if (this.curIssue) this.formIssues++;
        return { type: 'valid', min: this.min, dur, goodForm: !this.curIssue };
      }
      this.rejected++;
      return { type: 'rejected', min: this.min, dur };
    }
    return null;
  }
  // 0–1 progress toward the target depth for a UI gauge
  depth() {
    if (this.a == null) return 0;
    return Math.max(0, Math.min(1, (this.rest - this.a) / (this.rest - this.target)));
  }
  formPct() {
    return this.valid ? Math.round((100 * (this.valid - this.formIssues)) / this.valid) : 100;
  }
}

// Vertical jump: measures rise of the hip centre above standing baseline (centre-of-mass
// displacement, the standard definition of jump height). Pixels → cm using the athlete's
// height: nose-to-ankle distance ≈ 0.89 × standing height.
// A "jump" where the ankles do not leave the ground (tiptoe, arm swing, bending) is rejected.
export class JumpMeter {
  constructor({ heightCm = 165 } = {}) { this.heightCm = heightCm; this.reset(); }
  reset() {
    this.base = null; this.samples = []; this.state = 'calib';
    this.best = 0; this.attempts = []; this.rejected = 0;
  }
  // pts in image pixels: { hipY, ankleY, noseY }, t ms. Returns event or null.
  update({ hipY, ankleY, noseY }, t) {
    const body = ankleY - noseY;
    if (body <= 0) return null;
    if (this.state === 'calib' || this.state === 'ready') {
      // keep a rolling 0.8 s window of standing samples; baseline = their mean when still
      this.samples.push({ t, hipY, ankleY, body });
      while (this.samples.length && t - this.samples[0].t > 800) this.samples.shift();
      const ys = this.samples.map((s) => s.hipY);
      const spread = Math.max(...ys) - Math.min(...ys);
      if (this.samples.length >= 8 && spread < 0.02 * body) {
        const n = this.samples.length;
        this.base = {
          hipY: ys.reduce((s, v) => s + v, 0) / n,
          ankleY: this.samples.reduce((s, v) => s + v.ankleY, 0) / n,
          body: this.samples.reduce((s, v) => s + v.body, 0) / n,
        };
        if (this.state === 'calib') { this.state = 'ready'; return { type: 'ready' }; }
      }
      if (this.state === 'ready' && this.base && hipY < this.base.hipY - 0.06 * this.base.body) {
        this.state = 'air'; this.minHip = hipY; this.minAnkle = ankleY; this.samples = [];
        return { type: 'takeoff' };
      }
      return null;
    }
    if (this.state === 'air') {
      this.minHip = Math.min(this.minHip, hipY);
      this.minAnkle = Math.min(this.minAnkle, ankleY);
      if (hipY > this.base.hipY - 0.02 * this.base.body) {
        this.state = 'ready';
        const pxPerCm = this.base.body / (this.heightCm * 0.89);
        const cm = (this.base.hipY - this.minHip) / pxPerCm;
        const ankleLift = (this.base.ankleY - this.minAnkle) / pxPerCm;
        if (ankleLift < 6) { this.rejected++; return { type: 'rejected', cm, ankleLift }; }
        this.attempts.push(cm);
        this.best = Math.max(this.best, cm);
        return { type: 'jump', cm, best: this.best };
      }
    }
    return null;
  }
}

// ---------- Scoring (indicative norms for 30-second tests, ages ~14–25) ----------
export const NORMS = {
  squats: { M: 28, F: 25 },   // full squats in 30 s for an "excellent" rating
  situps: { M: 25, F: 21 },   // sit-ups in 30 s
  jump: { M: 55, F: 42 },     // vertical jump cm
};
export function rating(test, value, gender = 'M') {
  if (value == null) return null;
  const ex = NORMS[test][gender === 'F' ? 'F' : 'M'];
  return Math.round(20 + 79 * Math.max(0, Math.min(1, value / ex)));
}
export function overall(r) {
  const vals = ['squats', 'situps', 'jump'].map((k) => r[k]).filter((v) => v != null);
  return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : null;
}

// Suggest sports from relative strengths.
export function suggestSport(r) {
  const s = { squats: r.squats ?? 0, situps: r.situps ?? 0, jump: r.jump ?? 0 };
  const done = Object.values(s).filter(Boolean).length;
  if (!done) return null;
  if (done >= 2 && Math.min(...Object.values(s).filter(Boolean)) >= 82) return 'allround';
  const top = Object.entries(s).sort((a, b) => b[1] - a[1])[0][0];
  return { jump: 'jump', squats: 'power', situps: 'core' }[top];
}
